export const WORD = 65536
export const DATA_SIZE = 256
export const PROGRAM_SIZE = 512
export const STACK_SIZE = 32

export const instructions = {
  NOP:  [0x00, 0, 'Нет операции'],
  PUSH: [0x01, 0, 'Поместить число в стек'],
  READ: [0x02, 1, 'Заменить адрес на вершине значением из памяти'],
  WRITE:[0x03, 2, 'Записать значение под вершиной по адресу на вершине, снять оба'],
  DUP:  [0x04, 1, 'Дублировать вершину'],
  DROP: [0x05, 1, 'Снять верхнее слово'],
  SWAP: [0x06, 2, 'Поменять два верхних слова местами'],
  ROL:  [0x07, 3, 'Верхние слова от вершины: a b c → b c a'],
  ROR:  [0x08, 3, 'Верхние слова от вершины: a b c → c a b'],
  LDC:  [0x09, 1, 'Снять вершину в счётчик CNT'],
  STC:  [0x0A, 0, 'Положить CNT на стек'],
  INCC: [0x0B, 0, 'Увеличить CNT на 1'],
  DECC: [0x0C, 0, 'Уменьшить CNT на 1'],
  INC:  [0x10, 1, 'Увеличить вершину на 1'],
  DEC:  [0x11, 1, 'Уменьшить вершину на 1'],
  ADD:  [0x12, 2, 'Сложить два слова, установить перенос C'],
  ADC:  [0x13, 2, 'Сложить два слова и перенос C'],
  SUB:  [0x14, 2, 'Вычесть вершину из слова под ней'],
  MUL:  [0x15, 2, 'Умножить два слова, младшая часть на вершине'],
  CMP:  [0x16, 2, 'Сравнить слово под вершиной с вершиной, снять оба'],
  CMPC: [0x17, 1, 'Сравнить CNT с вершиной, снять вершину'],
  JMP:  [0x20, 0, 'Перейти без условия'],
  JZ:   [0x21, 0, 'Перейти при Z = 1'],
  JNZ:  [0x22, 0, 'Перейти при Z = 0'],
  JC:   [0x23, 0, 'Перейти при переносе или займе'],
  JLE:  [0x24, 0, 'Перейти при C = 1 или Z = 1 (меньше или равно)'],
  HALT: [0xFF, 0, 'Остановить процессор'],
} as const

export type Op = keyof typeof instructions
export const ops = Object.keys(instructions) as Op[]
export const hasArgument = (op: Op) => op === 'PUSH' || op.startsWith('J')
export const hex = (n: number, width = 4) => '0x' + n.toString(16).toUpperCase().padStart(width, '0')
export const binary = (n: number) => n.toString(2).padStart(16, '0')
export const formatInstruction = (op: Op, arg: number) => hasArgument(op) ? op + ' ' + arg : op
