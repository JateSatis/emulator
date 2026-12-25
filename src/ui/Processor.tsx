import { Cpu as Chip, Layers3 } from 'lucide-react'
import { stages, type Cpu } from '../emulator/cpu'
import { binary, formatInstruction, hex, instructions, ops, STACK_SIZE } from '../emulator/isa'

export function Processor({cpu}: {cpu: Cpu}) {
  const {ir, stack} = cpu
  const op = ir && ops.find(name => instructions[name][0] === ir.code)
  const registers = [
    ['PC', 'Счётчик команд', hex(cpu.pc)],
    ['SP', 'Размер стека', cpu.sp],
    ['CNT', 'Счётчик цикла', cpu.cnt],
    ['Z', 'Ноль', Number(cpu.zero)],
    ['C', 'Перенос', Number(cpu.carry)],
  ]

  return <section className="panel processor">
    <div className="heading">
      <h2><Chip/>Процессор</h2>
      <span className="muted">16 бит · Гарвардская архитектура</span>
    </div>
    <div className="stages">
      {stages.map((s, i) => <div key={s} className={i === cpu.stage ? 'active' : ''}>
        <b>{['FETCH','DECODE','EXECUTE','SAVE'][i]}</b>{s}
      </div>)}
    </div>
    <div className="detail" title={cpu.detail}>{cpu.detail}</div>
    <div className="divider-title">Регистры и флаги</div>
    <div className="registers">
      {registers.map(([name, title, value]) => <div key={name} title={String(title)}>
        <span>{name}</span><strong>{value}</strong>
      </div>)}
    </div>
    <div className="ir">
      <div><span>Регистр команды · IR</span><strong>{ir && op ? formatInstruction(op, ir.arg) : '—'}</strong></div>
      <div className="bits">
        <div><b>{ir ? binary(ir.code) : '················'}</b><span>Код операции {ir && hex(ir.code)}</span></div>
        <div><b>{ir ? binary(ir.arg) : '················'}</b><span>Аргумент {ir && hex(ir.arg)}</span></div>
      </div>
    </div>
    <div className="stack-title"><h2><Layers3/>Стек</h2><span className="muted">{cpu.sp} / {STACK_SIZE} слов</span></div>
    <div className="stack scroll">
      {stack.length === 0 && <div className="empty-stack"><Layers3/>Стек пуст</div>}
      {stack.slice().reverse().map((value, i) =>
        <div className={'stack-item ' + (i === 0 ? 'selected' : '')} key={i}>
          <span>#{stack.length - i - 1}</span><b>{value}</b><span>{hex(value)}</span><small>{i === 0 && 'Вершина'}</small>
        </div>)}
    </div>
  </section>
}
