import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Dices, ListTree, Play, RotateCcw, StepForward, Timer, X } from 'lucide-react'
import { Cpu } from '../emulator/cpu'
import { assemble } from '../emulator/assembler'
import { examples, makeData, reference, type Example } from '../emulator/examples'
import { hasArgument, hex, instructions, ops } from '../emulator/isa'
import { ProgramPanel } from './ProgramPanel'
import { Processor } from './Processor'
import { Memory } from './Memory'

function loadExample(key: Example) {
  const {source, a, b} = examples[key]
  const data = makeData(key, a, b)
  return {key, source, a, b, data, cpu: new Cpu(assemble(source), data)}
}

function Dialog({title, close, children}: {title: string, close: () => void, children: ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} onCancel={close} aria-label={title}>
    <div className="heading"><h2>{title}</h2><button className="icon" aria-label="Закрыть" onClick={close}><X/></button></div>
    {children}
  </dialog>
}

function Help() {
  return <div className="help">
    <p>Выберите задачу и нажмите «Запуск». «Команда» завершает одну инструкцию, «Стадия» выполняет один такт. «Сброс» возвращает исходные данные. Правка текста сбрасывает процессор. Чтобы загрузить изменённую программу, нажмите «Собрать».</p>
    <p>Память программ содержит 512 слов и отделена от памяти данных. Каждая инструкция занимает два 16-битных слова — код операции и аргумент (ноль при отсутствии). PC хранит адрес слова. В ассемблере доступны метки, числа в форматах 42, 0x2A и 0b101010. После символа ; текст игнорируется.</p>
    <p>Массив A начинается с адреса 0x0010, B — с 0x0020. Сначала хранится длина, затем элементы. Максимум записывается в 0x0030. Для суммы попарных произведений используются адреса 0x0030–0x0032 от младшего слова к старшему.</p>
    <p>При выполнении FETCH читает инструкцию в IR, DECODE определяет операцию и операнды, EXECUTE вычисляет результат, SAVE записывает изменения. Подсветка показывает последнюю выполненную стадию и её команду. Журнал хранит последние 1000 команд.</p>
    <p>SP указывает на первую свободную позицию. Z — нулевой результат, C — перенос или заём. При сравнении беззнаковых чисел C означает «меньше». Команды доступа к памяти сохраняют флаги.</p>
    <table><thead><tr><th>Код</th><th>Команда</th><th>Действие</th></tr></thead>
      <tbody>{ops.map(op => <tr key={op}><td>{hex(instructions[op][0])}</td><td>{op}{hasArgument(op) ? ' n' : ''}</td><td>{instructions[op][2]}</td></tr>)}</tbody>
    </table>
  </div>
}

function History({cpu}: {cpu: Cpu}) {
  const [expanded, setExpanded] = useState(false)
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => { if (log.current) log.current.scrollTop = 0 }, [cpu.count, expanded])
  return <section className={'panel history' + (expanded ? ' expanded' : '')}>
    <button className="log-head" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
      <ListTree/>Журнал выполнения<span className="badge">{cpu.count}</span>
      {expanded ? <ChevronDown/> : <ChevronUp/>}
    </button>
    <div className="scroll log" ref={log}>
      {!cpu.count && <span className="muted">Здесь появятся выполненные команды и изменения состояния процессора.</span>}
      {cpu.history.slice().reverse().map(entry =>
        <div key={entry.number}><span>#{entry.number}</span><span>{hex(entry.pc)}</span>
          <b>{entry.command}</b><span>{entry.change}</span></div>)}
    </div>
  </section>
}

export default function App() {
  const [model, setModel] = useState(() => loadExample('max'))
  const {key, data, cpu} = model
  const [source, setSource] = useState(model.source)
  const [error, setError] = useState('')
  const [help, setHelp] = useState(false)
  const [input, setInput] = useState<{a: string, b: string} | null>(null)
  const [inputError, setInputError] = useState('')
  const [drafts, setDrafts] = useState({max: examples.max.source, dot: examples.dot.source})
  const [arrays, setArrays] = useState({
    max: {a: examples.max.a, b: examples.max.b},
    dot: {a: examples.dot.a, b: examples.dot.b},
  })
  const dirty = source !== model.source
  const message = error || cpu.error
  const blocked = dirty || cpu.stopped
  const status = message ? 'Ошибка' : dirty ? 'Изменено' : cpu.halted ? 'Завершено' : cpu.ir ? 'Пауза' : 'Готов'

  function selectTask(next: Example) {
    const nextSource = drafts[next]
    const {a,b} = arrays[next]
    const initial = makeData(next, a, b)
    const template = loadExample(next)
    setDrafts({...drafts, [key]: source})
    setSource(nextSource)
    setError('')
    try {
      setModel({key: next, source: nextSource, a, b, data: initial, cpu: new Cpu(assemble(nextSource), initial)})
    } catch (e) {
      setModel({...template, a, b, data: initial, cpu: new Cpu(template.cpu.program, initial)})
      setError((e as Error).message)
    }
  }

  function editSource(text: string) {
    if (!dirty && (cpu.ir || cpu.error)) {
      setModel({...model, cpu: new Cpu(cpu.program, data)})
    }
    setSource(text)
    setError('')
  }

  function build(text: string) {
    try {
      const program = assemble(text)
      setModel({...model, source: text, cpu: new Cpu(program, data)})
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  function applyInput() {
    if (!input) return
    try {
      const next = makeData(key, input.a, input.b)
      setModel({...model, ...input, data: next, cpu: new Cpu(cpu.program, next)})
      setArrays({...arrays, [key]: input})
      setInput(null)
    } catch (e) {
      setInputError((e as Error).message)
    }
  }

  function execute(action: 'run' | 'step' | 'stepStage') {
    cpu[action]()
    setModel({...model})
  }

  return <div className="app">
    <main>
      <div className="panel toolbar">
        <label className="task">
          <select aria-label="Задача" value={key} onChange={e => selectTask(e.target.value as Example)}>
            <option value="max">1. Поиск максимума</option>
            <option value="dot">2. Свёртка массивов</option>
          </select><ChevronDown/>
        </label>
        <div className="controls">
          <button className="primary" disabled={blocked} onClick={() => execute('run')}><Play fill="currentColor"/>Запуск</button>
          <button disabled={blocked} onClick={() => execute('step')}><StepForward/>Команда</button>
          <button disabled={blocked} onClick={() => execute('stepStage')}><Timer/>Стадия</button>
          <button onClick={() => {setError(''); setModel({...model, cpu: new Cpu(cpu.program, data)})}}><RotateCcw/>Сброс</button>
        </div>
        <div className={'status ' + (message ? 'bad' : dirty || cpu.ir && !cpu.halted ? 'paused' : '')}>
          <i/>{status}<span>Команд <b>{cpu.count}</b></span>
        </div>
      </div>
      {message && <div role="alert">{message}</div>}
      <div className="workspace">
        <ProgramPanel cpu={cpu} source={source} dirty={dirty} setSource={editSource} showHelp={() => setHelp(true)}
          assemble={() => build(source)} restore={() => {
            const original = examples[key].source
            if (source !== original && !window.confirm('Заменить текущий код исходным примером?')) return
            setSource(original)
            build(original)
          }}/>
        <Processor cpu={cpu}/>
        <Memory task={key} initial={data} cpu={cpu} expected={reference(key, data)}
          edit={() => {setInputError(''); setInput({a:model.a,b:model.b})}}/>
      </div>
      <History cpu={cpu}/>
    </main>
    {help && <Dialog title="Справка по ассемблеру" close={() => setHelp(false)}><Help/></Dialog>}
    {input && <Dialog title="Входные данные" close={() => setInput(null)}>
      <form onSubmit={e => {e.preventDefault(); applyInput()}}>
        <p>Введите {key === 'max' ? 'от 6 до 15 чисел' : 'по 6 чисел'} от 0 до 65535 через пробел или запятую. Длина запишется автоматически.</p>
        <label>Массив A · 0x0010<input autoFocus value={input.a} onChange={e => setInput({...input,a:e.target.value})}/></label>
        {key === 'dot' && <label>Массив B · 0x0020<input value={input.b} onChange={e => setInput({...input,b:e.target.value})}/></label>}
        {inputError && <div role="alert">{inputError}</div>}
        <div className="form-actions">
          <button type="button" onClick={() => {
            const generate = (n: number) => Array.from({length: n}, () => Math.floor(Math.random()*1000)).join(' ')
            setInput({a:generate(key === 'max' ? 8 : 6),b:key === 'max' ? '' : generate(6)})
            setInputError('')
          }}><Dices/>Случайные</button>
          <button className="primary">Применить и сбросить</button>
        </div>
      </form>
    </Dialog>}
  </div>
}
