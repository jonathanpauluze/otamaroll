import type { Chart } from './types'

const key = 'otamaroll.projects.v1'
type Project = { id: string; chart: Chart; updated: number }

export function readProjects(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): Project[] {
  const projects = JSON.parse(storage.getItem(key) ?? '[]')
  if (!Array.isArray(projects) || projects.some(p => !p?.id || !Array.isArray(p.chart?.notes))) {
    throw new Error('Invalid project library')
  }
  return projects
}

// Read the latest library before writing so saving from another tab keeps unrelated projects.
export function saveProject(chart: Chart, current: string | null, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const id = current ?? (globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random())
  const project = { id, chart, updated: Date.now() }
  storage.setItem(key, JSON.stringify([project, ...readProjects(storage).filter(p => p.id !== id)]))
  return id
}

export function deleteProject(id: string, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
  const remaining = readProjects(storage).filter(project => project.id !== id)
  storage.setItem(key, JSON.stringify(remaining))
  return remaining
}
