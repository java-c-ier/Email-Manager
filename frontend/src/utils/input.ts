import type { KeyboardEvent } from 'react'

/** Prevents macOS accent picker on key-hold by bypassing native text pipeline. */
export function repeatKey(e: KeyboardEvent<HTMLInputElement>) {
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault()
    document.execCommand('insertText', false, e.key)
  }
}
