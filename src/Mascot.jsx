import { useEffect, useRef, useState } from 'react'
import { isTauri, quitApp } from './store'

async function openDashboard() {
  if (isTauri) {
    const { invoke } = await import('@tauri-apps/api/core')
    await invoke('show_dashboard')
  } else {
    window.open(location.pathname, '_blank')
  }
}

export default function Mascot() {
  const [mood, setMood] = useState('idle') // idle | happy | sleepy
  const [menu, setMenu] = useState(false)
  const press = useRef(null)
  const idleTimer = useRef(null)

  // Gets sleepy after 2 minutes without attention.
  const wake = () => {
    clearTimeout(idleTimer.current)
    setMood((m) => (m === 'sleepy' ? 'idle' : m))
    idleTimer.current = setTimeout(() => setMood('sleepy'), 120000)
  }
  useEffect(() => {
    wake()
    return () => clearTimeout(idleTimer.current)
  }, [])

  const onMouseDown = (e) => {
    if (e.button !== 0) return
    setMenu(false)
    press.current = { x: e.screenX, y: e.screenY, dragging: false }
  }

  const onMouseMove = async (e) => {
    const p = press.current
    if (!p || p.dragging) return
    // Moved more than a few pixels while holding: it's a drag, not a click.
    if (Math.hypot(e.screenX - p.x, e.screenY - p.y) > 4) {
      p.dragging = true
      if (isTauri) {
        const { getCurrentWindow } = await import('@tauri-apps/api/window')
        getCurrentWindow().startDragging()
      }
    }
  }

  const onMouseUp = () => {
    const p = press.current
    press.current = null
    if (p && !p.dragging) {
      setMood('happy')
      setTimeout(() => setMood('idle'), 900)
      openDashboard()
    }
  }

  const onContextMenu = (e) => {
    e.preventDefault()
    setMenu((v) => !v)
  }

  return (
    <div className="mascot-stage" onMouseEnter={wake}>
      <div
        className={`blob blob--${mood}`}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onContextMenu={onContextMenu}
        title="Click to open • Drag to move • Right-click for menu"
      >
        <div className="blob-body">
          <div className="blob-shine" />
          <div className="blob-face">
            <span className="eye" />
            <span className="eye" />
            <span className="cheek cheek--l" />
            <span className="cheek cheek--r" />
            <span className="mouth" />
          </div>
        </div>
        {mood === 'sleepy' && <span className="zzz">z</span>}
      </div>
      <div className="blob-shadow" />
      {menu && (
        <div className="mascot-menu">
          <button onClick={() => { setMenu(false); openDashboard() }}>Open</button>
          <button onClick={quitApp}>Quit</button>
        </div>
      )}
    </div>
  )
}
