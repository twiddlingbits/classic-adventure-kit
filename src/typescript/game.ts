import type { Definition, Variables } from '../types.ts'
import type { World } from '../world.ts'

export type Adventure<S extends Variables> = Definition<S> & {
  register: (world: World<S>) => void
}
type Widen<S> = { [K in keyof S]: S[K] extends number ? number : boolean }
export function defineGame<S extends Variables>(definition: Omit<Adventure<Widen<S>>, 'initial'> & {
  initial: S
}): Adventure<Widen<S>> {
  return definition as unknown as Adventure<Widen<S>>
}
