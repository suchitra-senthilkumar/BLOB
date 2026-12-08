import React from 'react'
import { createRoot } from 'react-dom/client'
import { isTauri } from './store'
import Mascot from './Mascot'
import Dashboard from './Dashboard'
import './styles.css'

// Both windows load this same page; the window label decides what to show.
// In a normal browser, add ?view=mascot to the URL to preview the mascot.
async function pickView() {
  if (isTauri) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    return getCurrentWindow().label
  }
  return new URLSearchParams(location.search).get('view') || 'dashboard'
}

pickView().then((view) => {
  const isMascot = view === 'mascot'
  document.documentElement.classList.add(isMascot ? 'is-mascot' : 'is-dashboard')
  createRoot(document.getElementById('root')).render(
    <React.StrictMode>{isMascot ? <Mascot /> : <Dashboard />}</React.StrictMode>
  )
})
