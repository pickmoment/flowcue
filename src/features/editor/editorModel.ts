import { type Routine } from '../../core/types'

export type Mutate = (r: Routine) => void
export type Pick = { block: number; index: number; cue: number; tab?: 'guide' | 'record' }
export function swap<T>(items: T[], index: number, direction: number) {
  const to = index + direction
  if (to >= 0 && to < items.length) [items[index], items[to]] = [items[to], items[index]]
}
