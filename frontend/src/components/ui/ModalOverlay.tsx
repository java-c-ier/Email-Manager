import { useState, useEffect } from 'react'

interface Props {
  onClose: () => void
  maxWidth?: string
  /** Render prop receives animated `close` fn — use it for X + Cancel buttons */
  children: (close: () => void) => React.ReactNode
}

/**
 * Animated modal backdrop + dialog wrapper.
 * - Backdrop fades in/out
 * - Dialog slides up + scales in; slides down + scales out
 * - Click-outside closes with animation
 * - Blocks browser/OS back-forward swipe while open (history lock)
 *
 * Usage:
 *   <ModalOverlay onClose={() => setModal(null)}>
 *     {(close) => <div>... <button onClick={close}>Cancel</button></div>}
 *   </ModalOverlay>
 */
export default function ModalOverlay({ onClose, maxWidth = 'max-w-md', children }: Props) {
  const [show, setShow] = useState(false)

  // Trigger enter on next frame so CSS transition fires
  useEffect(() => {
    const id = requestAnimationFrame(() => setShow(true))
    return () => cancelAnimationFrame(id)
  }, [])

  // Block browser/OS back-forward swipe gestures while modal is open.
  // overscroll-behavior-x: none tells the browser not to interpret horizontal
  // overscroll as back/forward navigation — no history stacking, no animation bleed.
  useEffect(() => {
    const root = document.documentElement
    const prev = root.style.overscrollBehaviorX
    root.style.overscrollBehaviorX = 'none'
    return () => { root.style.overscrollBehaviorX = prev }
  }, [])

  const close = () => {
    setShow(false)
    setTimeout(onClose, 210)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        background: show ? 'rgba(0,0,0,0.72)' : 'rgba(0,0,0,0)',
        transition: 'background 210ms ease',
      }}
      onMouseDown={e => { if (e.target === e.currentTarget) close() }}
    >
      <div
        className={`w-full ${maxWidth}`}
        style={{
          opacity: show ? 1 : 0,
          transform: show ? 'translateY(0px) scale(1)' : 'translateY(18px) scale(0.96)',
          transition: 'opacity 210ms ease, transform 210ms cubic-bezier(0.16,1,0.3,1)',
        }}
      >
        {children(close)}
      </div>
    </div>
  )
}
