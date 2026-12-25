import { instructions, hasArgument, PROGRAM_SIZE, WORD, type Op } from './isa.ts'

export interface Program {
  words: Uint16Array
  lines: number[]
}

function fail(line: number, message: string): never {
  throw new Error('Строка ' + line + ' — ' + message)
}

export function assemble(source: string): Program {
  const labels = new Map<string, number>()
  const rows: { op: Op, arg?: string, line: number }[] = []

  source.split('\n').forEach((raw, index) => {
    const line = index + 1
    let text = raw.split(';')[0].trim().toUpperCase()
    const label = text.match(/^([A-Z_]\w*):/)
    if (label) {
      if (labels.has(label[1])) fail(line, 'повторная метка ' + label[1])
      labels.set(label[1], rows.length * 2)
      text = text.slice(label[0].length).trim()
    }
    if (!text) return
    const parts = text.split(/\s+/)
    const op = parts[0] as Op
    if (!Object.hasOwn(instructions, op)) fail(line, 'неизвестная команда ' + op)
    if (parts.length !== (hasArgument(op) ? 2 : 1)) {
      fail(line, op + (hasArgument(op) ? ' требует один аргумент' : ' не принимает аргументы'))
    }
    if (rows.length >= PROGRAM_SIZE / 2) fail(line, 'память команд заполнена')
    rows.push({ op, arg: parts[1], line })
  })

  if (!rows.length) throw new Error('Введите программу')
  const words = new Uint16Array(rows.length * 2)
  rows.forEach(({op, arg, line}, i) => {
    words[i * 2] = instructions[op][0]
    if (arg === undefined) return
    const value = labels.get(arg) ?? (/^(\d+|0X[0-9A-F]+|0B[01]+)$/.test(arg) ? Number(arg) : NaN)
    if (!Number.isInteger(value) || value < 0 || value >= WORD) {
      fail(line, 'ожидается метка или целое число от 0 до 65535 вместо ' + arg)
    }
    if (op.startsWith('J') && (value % 2 !== 0 || value >= words.length)) {
      fail(line, 'переход должен вести на начало команды внутри программы')
    }
    words[i * 2 + 1] = value
  })
  return {words, lines: rows.map(row => row.line)}
}
