import { Download } from 'lucide-react'
import { chartToJson } from '../core/editor'
import type { Chart } from '../core/types'
import { t } from '../i18n'

export function ExportButton({ chart, toolbar = false }: { chart: Chart; toolbar?: boolean }) {
  const title = chart.title.trim() || t.untitled
  function exportJson() {
    const blob = new Blob([chartToJson(chart)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${title.replace(/[\\/:*?"<>|]+/g, '_')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return (
    <button type="button" className={toolbar ? 'tb export-song' : 'ghost icon-only export-song'}
      title={t.exportHint} aria-label={t.exportJson + ' · ' + title} onClick={exportJson}>
      <Download size={18} />
      {toolbar && <span className="tb-label">{t.exportJson}</span>}
    </button>
  )
}
