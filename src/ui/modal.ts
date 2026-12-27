import type { UIEvent } from 'react'

/** Shows the sticky modal head's divider only once the content has scrolled under it. */
export function onModalScroll(e: UIEvent<HTMLElement>) {
  const el = e.currentTarget
  el.querySelector('.modal-head')?.classList.toggle('stuck', el.scrollTop > 0)
}
