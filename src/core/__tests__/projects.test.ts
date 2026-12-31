import { expect, it } from 'vitest'
import { blankChart } from '../editor'
import { deleteProject, readProjects, saveProject } from '../projects'

function memory(value: string | null = null) {
  return {
    getItem: () => value,
    setItem: (_key: string, data: string) => { value = data },
  }
}

it('keeps independent songs with the same title and updates by ID after reload', () => {
  const storage = memory()
  const chart = blankChart('Untitled')
  const first = saveProject(chart, null, storage)
  const second = saveProject(chart, null, storage)
  const reopened = memory(storage.getItem())
  const edited = { ...chart, title: 'Renamed', notes: [{ time: 0, duration: 1, midi: 60 }] }
  saveProject(edited, first, reopened)
  expect(readProjects(reopened)).toMatchObject([{ id: first, chart: edited }, { id: second, chart }])
})

it('never replaces an unreadable collection with a new one', () => {
  const storage = memory('invalid')
  expect(() => saveProject(blankChart('New'), null, storage)).toThrow()
  expect(storage.getItem()).toBe('invalid')
})

it('deletes only the chosen ID and persists an empty library after the last deletion', () => {
  const storage = memory()
  const chart = blankChart('Untitled')
  const first = saveProject(chart, null, storage)
  const second = saveProject(chart, null, storage)
  expect(deleteProject(first, storage)).toMatchObject([{ id: second }])
  const reopened = memory(storage.getItem())
  expect(readProjects(reopened)).toMatchObject([{ id: second }])
  deleteProject(second, reopened)
  expect(readProjects(reopened)).toEqual([])
})
