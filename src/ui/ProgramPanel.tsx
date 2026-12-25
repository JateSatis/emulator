import { useEffect, useRef, useState } from 'react'
import { CircleHelp, CodeXml, Hammer, Undo2 } from 'lucide-react'
import { formatInstruction, hex, instructions, ops } from '../emulator/isa'
import type { Cpu } from '../emulator/cpu'

function highlight(line: string) {
  return line.split(/(;.*$|\b\w+\b)/g).map((token, i) => {
    const color = token.startsWith(';') ? 'comment'
      : Object.hasOwn(instructions, token.toUpperCase()) ? 'opcode'
      : /^\d/.test(token) ? 'number'
      : /[a-z_]/i.test(token) ? 'label' : ''
    return <span key={i} className={color}>{token}</span>
  })
}

interface Props {
  cpu: Cpu
  source: string
  dirty: boolean
  setSource: (s: string) => void
  assemble: () => void
  restore: () => void
  showHelp: () => void
}

export function ProgramPanel({cpu, source, dirty, setSource, assemble, restore, showHelp}: Props) {
  const [machine, setMachine] = useState(false)
  const editor = useRef<HTMLTextAreaElement>(null)
  const colors = useRef<HTMLDivElement>(null)
  const numbers = useRef<HTMLDivElement>(null)
  const table = useRef<HTMLDivElement>(null)
  const current = cpu.ir?.pc ?? cpu.pc
  const lines = source.split('\n')
  const active = dirty ? -1 : cpu.program.lines[current / 2]

  function scroll() {
    if (!editor.current || !colors.current || !numbers.current) return
    const {scrollLeft, scrollTop} = editor.current
    colors.current.style.transform = 'translate(' + -scrollLeft + 'px, ' + -scrollTop + 'px)'
    numbers.current.style.transform = 'translateY(' + -scrollTop + 'px)'
  }

  useEffect(() => {
    if (dirty) return
    const box = machine ? table.current : editor.current
    if (!box) return
    const y = machine ? current / 2 * 30 : (active - 1) * 21
    if (!cpu.ir || y < box.scrollTop || y + 64 > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, y - box.clientHeight / 3)
    }
    scroll()
  }, [active, current, dirty, cpu.ir, machine])

  return <section className="panel program">
    <div className="heading">
      <h2><CodeXml/>Программа</h2>
      <button className="text" onClick={restore} title="Вернуть исходный пример"><Undo2/>Вернуть пример</button>
    </div>
    <div className="tabs">
      <button className={!machine ? 'chosen' : ''} onClick={() => setMachine(false)}>Ассемблер</button>
      <button className={machine ? 'chosen' : ''} disabled={dirty} onClick={() => setMachine(true)}>Память команд</button>
    </div>
    {machine ? <div ref={table} className="scroll code-table">
      <table>
        <thead><tr><th>PC</th><th>Код</th><th>Арг.</th><th>Команда</th></tr></thead>
        <tbody>{cpu.program.lines.map((line, i) => {
          const code = cpu.program.words[i * 2]
          const arg = cpu.program.words[i * 2 + 1]
          const op = ops.find(name => instructions[name][0] === code)!
          return <tr key={line} className={current === i * 2 ? 'selected' : ''}>
            <td>{hex(i * 2)}</td><td>{hex(code)}</td><td>{hex(arg)}</td><td>{formatInstruction(op, arg)}</td>
          </tr>
        })}</tbody>
      </table>
    </div> : <div className="editor">
      <div className="gutter" aria-hidden="true"><div ref={numbers}>
        {lines.map((_, i) => <div key={i} className={i+1 === active ? 'current' : ''}>{i+1}</div>)}
      </div></div>
      <div className="paint" aria-hidden="true"><div ref={colors}>
        {lines.map((line, i) => <div key={i} className={i+1 === active ? 'current' : ''}>{highlight(line)}{' '}</div>)}
      </div></div>
      <textarea ref={editor} spellCheck={false} aria-label="Исходный код" wrap="off" autoCapitalize="off"
        value={source} onScroll={scroll} onChange={e => setSource(e.target.value)}/>
    </div>}
    <div className="program-footer">
      <button onClick={assemble}><Hammer/>Собрать</button>
      <button className="help-button" title="Справка по ассемблеру" aria-label="Справка" onClick={showHelp}><CircleHelp/></button>
      <span>{dirty ? 'Требуется сборка' : 'Команд ' + cpu.program.lines.length + ' · Слов ' + cpu.program.words.length}</span>
    </div>
  </section>
}
