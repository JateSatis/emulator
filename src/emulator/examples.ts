import { DATA_SIZE, WORD } from './isa.ts'

export const A = 0x10
export const B = 0x20
export const OUTPUT = 0x30

export const examples = {
  max: {
    title: 'Поиск максимума',
    a: '12 45 7 89 34 21 56 18',
    b: '',
    source: `PUSH 0x10
READ
LDC
PUSH 0
PUSH 0x30
WRITE

loop:
  STC
  PUSH 0x10
  ADD
  READ
  DUP
  PUSH 0x30
  READ
  CMP
  JLE skip
  PUSH 0x30
  WRITE
  JMP next
skip:
  DROP
next:
  DECC
  JNZ loop
  HALT`,
  },
  dot: {
    title: 'Свёртка массивов',
    a: '1200 450 700 89 34 21',
    b: '72 160 60 8 21 14',
    source: `PUSH 0x10
READ
LDC
PUSH 0
PUSH 0x30
WRITE
PUSH 0
PUSH 0x31
WRITE
PUSH 0
PUSH 0x32
WRITE

loop:
  STC
  PUSH 0x10
  ADD
  READ
  STC
  PUSH 0x20
  ADD
  READ
  MUL

  PUSH 0x30
  READ
  ADD
  PUSH 0x30
  WRITE
  PUSH 0x31
  READ
  ADC
  PUSH 0x31
  WRITE
  PUSH 0
  PUSH 0x32
  READ
  ADC
  PUSH 0x32
  WRITE

  DECC
  JNZ loop
  HALT`,
  },
}

export type Example = keyof typeof examples

function parseArray(text: string, name: string, isDot: boolean) {
  const items = text.trim().split(/[\s,;]+/)
  if (isDot ? items.length !== 6 : items.length < 6 || items.length > 15) {
    throw new Error('Массив ' + name + (isDot ? ' должен содержать 6 чисел' : ' должен содержать от 6 до 15 чисел'))
  }
  if (items.some(item => !/^\d+$/.test(item) || Number(item) >= WORD)) {
    throw new Error('Массив ' + name + ' — нужны целые числа от 0 до 65535')
  }
  return items.map(Number)
}

export function makeData(key: Example, first: string, second: string) {
  const data = new Uint16Array(DATA_SIZE)
  const a = parseArray(first, 'A', key === 'dot')
  data.set([a.length, ...a], A)
  if (key === 'dot') {
    const b = parseArray(second, 'B', true)
    data.set([b.length, ...b], B)
  }
  return data
}

export function readResult(key: Example, data: Uint16Array) {
  if (key === 'max') return data[OUTPUT]
  return data[OUTPUT] + WORD * data[OUTPUT + 1] + WORD ** 2 * data[OUTPUT + 2]
}

export function reference(key: Example, data: Uint16Array) {
  const values = data.slice(A + 1, A + 1 + data[A])
  if (key === 'max') return Math.max(...values)
  return values.reduce((sum, value, i) => sum + value * data[B + 1 + i], 0)
}
