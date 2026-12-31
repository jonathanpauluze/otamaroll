import { afterEach, expect, it, vi } from 'vitest'
import { firstVisit, rememberLesson } from '../firstVisit'

afterEach(() => vi.unstubAllGlobals())

it('offers the lesson once even if no song settings were saved', () => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: data.get.bind(data), setItem: data.set.bind(data) })
  expect(firstVisit()).toBe(true)
  rememberLesson()
  expect(firstVisit()).toBe(false)
})

it('leaves existing players on their saved song', () => {
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'otamaroll' ? '{}' : null })
  expect(firstVisit()).toBe(false)
})

it('allows the player to exit when storage is blocked', () => {
  const denied = () => { throw new Error('Storage unavailable') }
  vi.stubGlobal('localStorage', { getItem: denied, setItem: denied })
  expect(firstVisit()).toBe(false)
  expect(rememberLesson).not.toThrow()
})
