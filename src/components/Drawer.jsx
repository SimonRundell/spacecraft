/**
 * @file A right-hand slide-in drawer: Escape/scrim-click to close, focus
 * moved to the panel on open and back to the trigger on close. Shared by the
 * instructions drawer and the engine shop.
 */

import { useEffect, useId, useRef } from 'react'

/**
 * @param {Object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {{current: HTMLElement|null}} [props.returnFocusRef] Element to return focus to on close.
 * @param {string} props.title
 * @param {import('react').ReactNode} props.children
 */
export function Drawer({ open, onClose, returnFocusRef, title, children }) {
  const panelRef = useRef(null)
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus()
    const trigger = returnFocusRef?.current
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      trigger?.focus()
    }
  }, [open, onClose, returnFocusRef])

  if (!open) return null

  return (
    <div className="drawer-scrim" onClick={onClose}>
      <div
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer__header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="drawer__body">{children}</div>
      </div>
    </div>
  )
}
