import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assemble } from '../src/emulator/assembler.ts'
import { Cpu } from '../src/emulator/cpu.ts'
import { A, B, OUTPUT, examples, makeData, readResult, reference } from '../src/emulator/examples.ts'
import { STACK_SIZE } from '../src/emulator/isa.ts'

function run(source: string) {
  const cpu = new Cpu(assemble(source))
  cpu.run()
  return cpu
}

function check(key: 'max' | 'dot', a: number[], b: number[] = []) {
  const memory = makeData(key, a.join(' '), b.join(' '))
  const cpu = new Cpu(assemble(examples[key].source), memory)
  cpu.run()
  const expected = key === 'max'
    ? Math.max(...a)
    : Number(a.reduce((s, x, i) => s + BigInt(x) * BigInt(b[i]), 0n))
  assert.equal(cpu.error, '')
  assert.ok(cpu.halted)
  assert.equal(cpu.cnt, 0)
  assert.equal(cpu.sp, 0)
  assert.equal(reference(key, memory), expected)
  assert.equal(readResult(key, cpu.data), expected)
  assert.deepEqual(cpu.data.slice(A, OUTPUT), memory.slice(A, OUTPUT))
  assert.equal(memory[OUTPUT], 0)
  return cpu
}

test('Максимум в начале, середине, конце, равные числа и нули', () => {
  for (const index of [0, 7, 14]) {
    const a = Array(15).fill(1)
    a[index] = 65535
    check('max', a)
  }
  check('max', Array(6).fill(0))
  check('max', Array(8).fill(8192))
  check('max', [12,45,7,89,34,21])
})

test('Свёртка, включая перенос в третье слово', () => {
  const max = Array(6).fill(65535)
  check('dot', [1,2,3,4,5,6], [6,5,4,3,2,1])
  check('dot', max, Array(6).fill(0))
  const cpu = check('dot', max, max)
  assert.deepEqual([...cpu.data.slice(OUTPUT, OUTPUT + 3)], [6, 65524, 5])
  assert.equal(cpu.data[B], 6)
  assert.equal(readResult('dot', cpu.data), 25769017350)
})

test('По 150 воспроизводимых наборов на каждую задачу', () => {
  let seed = 12
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed >>> 16
  }
  for (let i = 0; i < 150; i++) {
    check('max', Array.from({length: 6 + i % 10}, rand))
    check('dot', Array.from({length: 6}, rand), Array.from({length: 6}, rand))
  }
})

test('До записи состояние не изменяется. Шаг завершает частично выполненную команду', () => {
  const cpu = new Cpu(assemble('PUSH 42\nPUSH 8\nWRITE\nHALT'))
  cpu.stepStage()
  assert.equal(cpu.ir?.arg, 42)
  assert.equal(cpu.op, null)
  cpu.stepStage()
  assert.equal(cpu.op, 'PUSH')
  cpu.stepStage()
  assert.equal(cpu.sp, 0)
  assert.equal(cpu.pc, 0)
  cpu.step()
  assert.equal(cpu.pc, 2)
  assert.equal(cpu.sp, 1)
  cpu.step()
  for (let i = 0; i < 3; i++) cpu.stepStage()
  assert.equal(cpu.data[8], 0)
  cpu.stepStage()
  assert.equal(cpu.data[8], 42)
  cpu.run()
  cpu.step()
  assert.equal(cpu.count, 4)
})

test('Три режима дают одинаковую память, стек и трассу', () => {
  for (const key of ['max', 'dot'] as const) {
    const task = examples[key]
    const memory = makeData(key, task.a, task.b)
    const program = assemble(task.source)
    const full = new Cpu(program, memory)
    full.run()
    assert.ok(full.halted)
    for (const byStage of [true,false]) {
      const cpu = new Cpu(program, memory)
      for (let i=0; i<full.count * (byStage ? 4 : 1); i++) {
        if (byStage) cpu.stepStage()
        else cpu.step()
      }
      assert.deepEqual(cpu, full)
    }
  }
})

test('Ассемблер кодирует метки, регистр символов, литералы и номера строк', () => {
  const p = assemble(' start: push 0xFFFF ; число\n\nJmP end\nPUSH 0b10\nend: halt')
  assert.deepEqual([...p.words], [1,65535,32,6,1,2,255,0])
  assert.deepEqual(p.lines, [1,3,4,5])
  assert.deepEqual(run('jmp end\npush 5\nend: halt').stack, [])
  for (const src of ['', 'PUSH', 'JMP missing', 'BAD', 'ADD 5', 'PUSH -1', 'PUSH 65536', 'JMP 1', 'JMP 2', 'a: aDD\na: HALT','NOP\n'.repeat(257)]) {
    assert.throws(() => assemble(src))
  }
})

test('Стек, счётчик, сравнение, переносы и переходы', () => {
  assert.deepEqual(run('PUSH 1\nPUSH 2\nPUSH 3\nROL\nHALT').stack, [3,1,2])
  assert.deepEqual(run('PUSH 1\nPUSH 2\nPUSH 3\nROR\nHALT').stack, [2,3,1])
  assert.deepEqual(run('PUSH 2\nDUP\nINC\nSWAP\nSUB\nDEC\nHALT').stack, [0])
  assert.deepEqual(run('PUSH 5\nLDC\nINCC\nPUSH 6\nCMPC\nJZ ok\nDROP\nok: STC\nHALT').stack, [6])
  assert.deepEqual(run('NOP\nPUSH 65535\nPUSH 1\nADD\nJC ok\nDROP\nok: PUSH 0\nADC\nHALT').stack, [1])
  assert.deepEqual(run('PUSH 65535\nPUSH 65535\nMUL\nHALT').stack, [65534, 1])
})

test('Ошибки данных, стека, адресов и бесконечных циклов', () => {
  for (const s of ['1 2', '0 1 2 3 4 65536','-1 1 2 3 4 5','1 2 3 4 X 6','1 2 3 4 0.1 6','1 '.repeat(16)]) {
    assert.throws(() => makeData('max', s, ''))
  }
  assert.throws(() => makeData('dot','1 2 3 4 5 6','1 2 3 4 5 6 7'))
  for (const src of ['DROP', 'PUSH 256\nREAD','PUSH 3\nPUSH 65535\nWRITE','NOP','PUSH 0\n'.repeat(STACK_SIZE+1)]) {
    assert.ok(run(src).error)
  }
  const loop = run('loop: JMP loop')
  assert.match(loop.error,/Лимит/)
  assert.equal(loop.history.length, 1000)
})
