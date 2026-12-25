import type { Program } from './assembler.ts'
import { DATA_SIZE, formatInstruction, hex, instructions, ops, STACK_SIZE, WORD, type Op } from './isa.ts'

export const stages = ['Выборка', 'Декодирование', 'Исполнение', 'Запись']

interface Effect {
  pop: number
  push: number[]
  pc: number
  cnt?: number
  zero?: boolean
  carry?: boolean
  write?: number
  address?: number
  halt?: boolean
}

export interface RecordEntry {
  number: number
  pc: number
  command: string
  change: string
}

export class Cpu {
  program: Program
  data: Uint16Array
  stack: number[] = []
  pc = 0
  cnt = 0
  zero = false
  carry = false
  halted = false
  error = ''
  count = 0
  stage = -1
  ir: { pc: number, code: number, arg: number } | null = null
  op: Op | null = null
  operands: number[] = []
  effect: Effect | null = null
  detail = 'Готов к выборке первой команды'
  history: RecordEntry[] = []

  constructor(program: Program, data = new Uint16Array(DATA_SIZE)) {
    this.program = program
    this.data = data.slice()
  }

  get sp() {
    return this.stack.length
  }

  get stopped() {
    return this.halted || Boolean(this.error)
  }

  private fetch() {
    const { words } = this.program
    if (this.pc >= words.length) throw new Error('Конец программы без HALT')
    this.ir = {pc: this.pc, code: words[this.pc], arg: words[this.pc + 1]}
    this.op = null
    this.operands = []
    this.effect = null
    this.detail = 'IR ← память команд [' + hex(this.pc) + ', ' + hex(this.pc + 1) + ']'
  }

  private decode() {
    const {code, arg} = this.ir!
    const op = ops.find(name => instructions[name][0] === code)
    if (!op) throw new Error('Неизвестный код операции ' + hex(code))
    this.op = op
    const needed = instructions[op][1]
    if (this.sp < needed) throw new Error(op + ' — недостаточно слов в стеке')
    this.operands = this.stack.slice(this.sp - needed)
    this.detail = formatInstruction(op, arg) + ' · ' + instructions[op][2]
  }

  private execute() {
    const op = this.op!
    const arg = this.ir!.arg
    const [a, b, c] = this.operands
    const next: Effect = {pc: this.pc + 2, pop: this.operands.length, push: []}
    const arithmetic = (n: number) => {
      const low = n & 0xFFFF
      next.zero = low === 0
      next.carry = n >= WORD || n < 0
      return low
    }

    switch (op) {
      case 'NOP': break
      case 'PUSH': next.push = [arg]; break
      case 'READ':
        if (a >= DATA_SIZE) throw new Error('Чтение за границей ОЗУ по адресу ' + hex(a))
        next.address = a
        next.push = [this.data[a]]
        break
      case 'WRITE':
        if (b >= DATA_SIZE) throw new Error('Запись за границей ОЗУ по адресу ' + hex(b))
        next.address = b
        next.write = a
        break
      case 'DUP': next.push = [a, a]; break
      case 'DROP': break
      case 'SWAP': next.push = [b, a]; break
      case 'ROL': next.push = [c, a, b]; break
      case 'ROR': next.push = [b, c, a]; break
      case 'LDC': next.cnt = a; break
      case 'STC': next.push = [this.cnt]; break
      case 'INCC': next.cnt = arithmetic(this.cnt + 1); break
      case 'DECC': next.cnt = arithmetic(this.cnt - 1); break
      case 'INC': next.push = [arithmetic(a + 1)]; break
      case 'DEC': next.push = [arithmetic(a - 1)]; break
      case 'ADD': next.push = [arithmetic(a + b)]; break
      case 'ADC': next.push = [arithmetic(a + b + Number(this.carry))]; break
      case 'SUB': next.push = [arithmetic(a - b)]; break
      case 'MUL': {
        const product = a * b
        next.push = [Math.floor(product / WORD), product % WORD]
        next.zero = product === 0
        next.carry = product >= WORD
        break
      }
      case 'CMP': arithmetic(a - b); break
      case 'CMPC': arithmetic(this.cnt - a); break
      case 'JMP': next.pc = arg; break
      case 'JZ': if (this.zero) next.pc = arg; break
      case 'JNZ': if (!this.zero) next.pc = arg; break
      case 'JC': if (this.carry) next.pc = arg; break
      case 'JLE': if (this.zero || this.carry) next.pc = arg; break
      case 'HALT': next.halt = true; next.pc = this.pc; break
    }
    if (this.sp - next.pop + next.push.length > STACK_SIZE) throw new Error('Переполнение стека')
    this.effect = next
    this.detail = 'Вычислено · ' + this.describe(next)
  }

  private describe(next: Effect) {
    const changes: string[] = []
    if (next.halt) return 'Процессор остановлен'
    if (next.write !== undefined) changes.push('ОЗУ[' + hex(next.address!) + '] ← ' + next.write)
    else if (next.address !== undefined) changes.push('ОЗУ[' + hex(next.address) + '] → ' + next.push[0])
    else if (next.pop || next.push.length) {
      changes.push('Стек ' + (this.operands.join(', ') || '∅') + ' → ' + (next.push.join(', ') || '∅'))
    }
    if (next.cnt !== undefined) changes.push('CNT ← ' + next.cnt)
    if (next.zero !== undefined) changes.push('Z=' + Number(next.zero) + ' C=' + Number(next.carry))
    if (this.op!.startsWith('J') || !changes.length) changes.push('PC ← ' + hex(next.pc))
    return changes.join(' · ')
  }

  private save() {
    const result = this.effect!
    const change = this.describe(result)
    this.stack.splice(this.sp - result.pop, result.pop, ...result.push)
    if (result.write !== undefined) this.data[result.address!] = result.write
    this.cnt = result.cnt ?? this.cnt
    this.zero = result.zero ?? this.zero
    this.carry = result.carry ?? this.carry
    this.pc = result.pc
    this.halted = result.halt ?? false
    this.count++
    this.detail = change
    this.history.push({
      number: this.count,
      pc: this.ir!.pc,
      command: formatInstruction(this.op!, this.ir!.arg),
      change,
    })
    if (this.history.length > 1000) this.history.shift()
  }

  stepStage() {
    if (this.stopped) return
    this.stage = (this.stage + 1) % stages.length
    try {
      switch (this.stage) {
        case 0: this.fetch(); break
        case 1: this.decode(); break
        case 2: this.execute(); break
        case 3: this.save(); break
      }
    } catch (e) {
      this.error = 'PC ' + hex(this.pc) + ' · ' + (e as Error).message
      this.detail = this.error
    }
  }

  step() {
    do {
      this.stepStage()
    } while (!this.stopped && this.stage !== 3)
  }

  run(limit = 10000) {
    for (let i = 0; i < limit && !this.stopped; i++) this.step()
    if (!this.stopped) this.error = 'Лимит ' + limit + ' команд. Проверьте условия выхода из цикла.'
  }
}
