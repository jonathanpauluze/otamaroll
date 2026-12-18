import { useSyncExternalStore } from 'react'
import { practice } from '../practice/practice'

export function usePractice() {
  return useSyncExternalStore(
    (fn) => practice.subscribe(fn),
    () => practice.snapshot,
  )
}
