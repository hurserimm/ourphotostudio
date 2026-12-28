import { useSyncExternalStore } from 'react'

export function createStore<T extends object>(initial: T) {
  let state = initial
  const subs = new Set<() => void>()
  const get = () => state
  const set = (patch: Partial<T> | ((s: T) => Partial<T>)) => {
    state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
    subs.forEach((f) => f())
  }
  const subscribe = (f: () => void) => {
    subs.add(f)
    return () => { subs.delete(f) }
  }
  return { get, set, subscribe, use: () => useSyncExternalStore(subscribe, get) }
}
