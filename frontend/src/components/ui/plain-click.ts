import type { MouseEvent } from 'react'

/** A plain left click, with no modifier. Anything else on a link (ctrl, shift,
 *  cmd, middle button) is the browser's to handle -- a new tab or window --
 *  so the in-app navigation steps aside. */
export function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
}
