import { useEffect, useRef, useState } from 'react'
import { Database, PencilLine, CircleCheck, CircleX } from 'lucide-react'
import { A, B, OUTPUT, readResult, type Example } from '../emulator/examples'
import type { Cpu } from '../emulator/cpu'
import { DATA_SIZE, hex } from '../emulator/isa'

interface Props {
  cpu: Cpu
  task: Example
  initial: Uint16Array
  expected: number
  edit: () => void
}

export function Memory({cpu, task, initial, expected, edit}: Props) {
  const [all, setAll] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const address = cpu.effect?.address
  const result = readResult(task, cpu.data)
  const equal = result === expected
  const dot = task === 'dot'
  const names = new Map<number, string>()
  names.set(A, 'Длина A')
  for (let i=1; i<=initial[A]; i++) names.set(A + i, 'A[' + (i - 1) + ']')
  if (dot) {
    names.set(B, 'Длина B')
    for (let i=1; i<=initial[B]; i++) names.set(B + i, 'B[' + (i - 1) + ']')
  }
  names.set(OUTPUT, dot ? 'S · младшее' : 'Максимум')
  if (dot) {
    names.set(OUTPUT + 1, 'S · среднее')
    names.set(OUTPUT + 2, 'S · старшее')
  }
  const rows = Array.from({length: DATA_SIZE}, (_, i) => i)
    .filter(i => all || names.has(i) || cpu.data[i] !== 0 || address === i)

  useEffect(() => {
    const el = box.current
    if (!el) return
    if (!cpu.ir || cpu.halted) el.scrollTop = 0
    if (address === undefined && !cpu.halted) return
    const tr = cpu.halted
      ? Array.from(el.querySelectorAll<HTMLTableRowElement>('.output')).at(-1)
      : el.querySelector<HTMLTableRowElement>('.selected')
    if (tr && (tr.offsetTop < el.scrollTop + 29 || tr.offsetTop + 30 > el.scrollTop + el.clientHeight)) {
      el.scrollTop = tr.offsetTop - el.clientHeight / 2
    }
  }, [address, cpu.ir, cpu.halted, all])

  return <section className="panel memory">
    <div className="heading">
      <h2><Database/>Память данных</h2>
      <button className="text" onClick={edit}><PencilLine/>Изменить</button>
    </div>
    <div className="memory-options">
      <span>ОЗУ · 256 × 16 бит</span>
      <label><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)}/>Все ячейки</label>
    </div>
    <div className="scroll ram" ref={box}>
      <table>
        <thead><tr><th>Адрес</th><th>Данные</th><th>DEC</th><th>HEX</th></tr></thead>
        <tbody>{rows.map(i => <tr key={i} className={
          (i >= OUTPUT && i < OUTPUT + (dot ? 3 : 1) ? 'output ' : '') +
          (address === i ? 'selected' : '')}>
          <td>{hex(i)}</td><td>{names.get(i) ?? '—'}</td>
          <td>{cpu.data[i]}</td><td>{hex(cpu.data[i])}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className={'result ' + (cpu.halted ? equal ? 'success' : 'wrong' : '')}>
      <div><span>Результат</span>
        {cpu.halted && (equal ? <small><CircleCheck/>Совпадает</small> : <small><CircleX/>Расхождение</small>)}
      </div>
      <strong>{cpu.halted ? result : '—'}</strong>
      <div><span>Эталон · {expected}</span><span>{dot ? '0x0030 – 0x0032' : '0x0030'}</span></div>
    </div>
  </section>
}
