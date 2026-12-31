import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, X } from 'lucide-react'
import type { Technique } from '../core/techniques'
import { t } from '../i18n'
import { isCompact } from '../state/store'

export function TechniqueIcon({ technique }: { technique: Technique }) {
  return (
    <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      {technique === 'slide' && <>
        <path d="M4 12L16 4" />
        <circle cx="4" cy="12" r="2" /><circle cx="16" cy="4" r="2" />
      </>}
      {technique === 'vibrato' && <path d="M1 8q2.25 -7 4.5 0t4.5 0t4.5 0t4.5 0" />}
      {technique === 'wah' && <>
        <ellipse cx="10" cy="8" rx="8" ry="5.5" />
        <ellipse cx="10" cy="9" rx="4" ry="2" fill="currentColor" stroke="none" />
      </>}
    </svg>
  )
}

interface Props {
  technique: 'slide' | 'vibrato'
  index: number | null
  hint: string
  enabled: boolean
  active: boolean
  onToggle: () => void
  children: ReactNode
}

export function TechniquePopover({ technique, index, hint, enabled, active, onToggle, children }: Props) {
  const label = technique === 'slide' ? t.slideSettings : t.vibratoSettings
  const [panelNote, setPanelNote] = useState<number | null>(null)
  const shown = useRef(false)
  if (panelNote !== null && panelNote !== index) setPanelNote(null)
  const open = panelNote !== null && panelNote === index && enabled
  const split = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    if (!open) return
    shown.current = true
    const panel = dialog.current!
    const anchor = split.current!
    const close = () => setPanelNote(null)
    const outside = (event: PointerEvent) => {
      if (!anchor.contains(event.target as Node)) close()
    }
    const position = () => {
      if (isCompact()) return
      const rect = anchor.getBoundingClientRect()
      panel.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - panel.offsetWidth - 8)) + 'px'
      panel.style.top = Math.min(rect.bottom + 8, window.innerHeight - panel.offsetHeight - 8) + 'px'
    }
    if (isCompact()) panel.showModal()
    else {
      panel.show()
      position()
      document.addEventListener('pointerdown', outside, true)
    }
    const media = window.matchMedia('(max-width: 700px), (max-height: 520px)')
    media.addEventListener('change', close)
    window.addEventListener('resize', position)
    return () => {
      panel.close()
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('resize', position)
      media.removeEventListener('change', close)
    }
  }, [open])

  return (
    <div ref={split} className="technique-split" data-technique={technique}>
      <button className={active ? 'on' : ''} disabled={!enabled} aria-pressed={active} title={hint}
        onClick={() => {
          setPanelNote(!active && !shown.current ? index : null)
          onToggle()
        }}>
        <TechniqueIcon technique={technique} />{t[technique]}
      </button>
      <button className={active ? 'on' : ''} disabled={!enabled}
        aria-label={label} title={enabled ? label : hint} aria-haspopup="dialog" aria-expanded={open}
        onClick={() => setPanelNote(open ? null : index)}>
        <ChevronDown size={16} />
      </button>
      {open && (
        <dialog ref={dialog} className="technique-options" aria-label={label}
          onCancel={() => setPanelNote(null)}
          onClick={e => { if (e.target === e.currentTarget) setPanelNote(null) }}
          onKeyDown={e => {
            e.stopPropagation()
            if (e.key === 'Escape') {
              e.preventDefault()
              setPanelNote(null)
            }
          }}>
          <div>
            <header>
              <strong><TechniqueIcon technique={technique} />{t[technique]}</strong>
              <button className="ghost icon-only" aria-label={t.close} onClick={() => setPanelNote(null)}><X size={17} /></button>
            </header>
            {children}
          </div>
        </dialog>
      )}
    </div>
  )
}

export function TechniqueOptions<T extends string>({ label, choices, labels, value, onChange }: {
  label: string
  choices: readonly T[]
  labels: Record<T, string>
  value: T | undefined
  onChange: (value: T) => void
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div>
        {choices.map(choice => (
          <button key={choice} aria-pressed={value === choice} onClick={() => onChange(choice)}>
            {labels[choice]}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
