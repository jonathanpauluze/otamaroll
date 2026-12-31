import { useId, useLayoutEffect, useRef } from 'react'
import { t } from '../i18n'

interface Props {
  title: string
  message: string
  confirmLabel: string
  error?: string
  onCancel: () => void
  onConfirm: () => void
}

export function ConfirmationDialog({ title, message, confirmLabel, error, onCancel, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const messageId = useId()

  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} className="modal confirmation" aria-labelledby={titleId} aria-describedby={messageId}
      onCancel={onCancel} onClick={e => { if (e.target === e.currentTarget) onCancel() }}>
      <div>
        <h2 id={titleId}>{title}</h2>
        <p id={messageId}>{message}</p>
        {error && <p role="alert">{error}</p>}
        <div className="confirmation-actions">
          <button type="button" onClick={onCancel}>{t.cancel}</button>
          <button type="button" className="confirm-delete" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </dialog>
  )
}
