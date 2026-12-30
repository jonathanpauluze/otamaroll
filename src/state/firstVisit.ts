const SEEN = 'otamaroll.firstNote'

export function firstVisit() {
  try {
    return !localStorage.getItem(SEEN) && !localStorage.getItem('otamaroll')
  } catch {
    return false
  }
}

export function rememberLesson() {
  try { localStorage.setItem(SEEN, '1') } catch { /* Storage may be unavailable. */ }
}
