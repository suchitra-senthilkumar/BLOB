// Storage layer.
// In the desktop app (Tauri) everything is saved in SQLite.
// In a normal browser (e.g. testing in Codespaces) it falls back to localStorage,
// so you can build the whole dashboard without compiling anything.
import { defaultData } from './defaults'

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

const LS_KEY = 'blob-data'
let dbPromise = null

function getDb() {
  if (!dbPromise) {
    dbPromise = import('@tauri-apps/plugin-sql').then(({ default: Database }) =>
      Database.load('sqlite:blob.db')
    )
  }
  return dbPromise
}

const normShortcut = (s) => ({
  ...s,
  note: s.note ?? '',
  favorite: !!s.favorite,
  last_opened: s.last_opened ?? null,
})

// ---------- browser fallback ----------
function lsRead() {
  try {
    const raw = localStorage.getItem(LS_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
function lsWrite(data) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data))
  } catch {
    /* storage unavailable: keep working in memory */
  }
}
function lsUpdate(fn) {
  const data = lsRead() || { categories: [], shortcuts: [] }
  fn(data)
  lsWrite(data)
}
function upsert(list, item) {
  const i = list.findIndex((x) => x.id === item.id)
  if (i >= 0) list[i] = item
  else list.push(item)
}

// ---------- public API ----------
export async function loadData() {
  if (!isTauri) {
    const data = lsRead()
    if (data) return data
    const fresh = defaultData()
    lsWrite(fresh)
    return fresh
  }
  const db = await getDb()
  const seeded = await db.select("SELECT value FROM settings WHERE key = 'seeded'")
  if (seeded.length === 0) {
    const fresh = defaultData()
    await replaceAll(fresh)
    return fresh
  }
  const categories = await db.select('SELECT * FROM categories ORDER BY position')
  const shortcuts = await db.select('SELECT * FROM shortcuts ORDER BY position')
  return { categories, shortcuts: shortcuts.map(normShortcut) }
}

export async function saveShortcut(s) {
  if (!isTauri) return lsUpdate((d) => upsert(d.shortcuts, s))
  const db = await getDb()
  await db.execute(
    `INSERT OR REPLACE INTO shortcuts
     (id, name, target, kind, icon, note, category_id, favorite, position, last_opened)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [s.id, s.name, s.target, s.kind, s.icon || null, s.note || null, s.category_id, s.favorite ? 1 : 0, s.position, s.last_opened]
  )
}

export async function deleteShortcut(id) {
  if (!isTauri) return lsUpdate((d) => (d.shortcuts = d.shortcuts.filter((s) => s.id !== id)))
  const db = await getDb()
  await db.execute('DELETE FROM shortcuts WHERE id = $1', [id])
}

export async function saveCategory(c) {
  if (!isTauri) return lsUpdate((d) => upsert(d.categories, c))
  const db = await getDb()
  await db.execute('INSERT OR REPLACE INTO categories (id, name, position) VALUES ($1, $2, $3)', [
    c.id,
    c.name,
    c.position,
  ])
}

export async function deleteCategory(id) {
  if (!isTauri)
    return lsUpdate((d) => {
      d.categories = d.categories.filter((c) => c.id !== id)
      d.shortcuts = d.shortcuts.filter((s) => s.category_id !== id)
    })
  const db = await getDb()
  await db.execute('DELETE FROM shortcuts WHERE category_id = $1', [id])
  await db.execute('DELETE FROM categories WHERE id = $1', [id])
}

// Used by restore-from-backup and reset-to-default.
export async function replaceAll(data) {
  if (!isTauri) return lsWrite(data)
  const db = await getDb()
  await db.execute('DELETE FROM shortcuts')
  await db.execute('DELETE FROM categories')
  for (const c of data.categories) await saveCategory(c)
  for (const s of data.shortcuts) await saveShortcut(normShortcut(s))
  await db.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('seeded', '1')")
}

export async function launch(s) {
  if (!isTauri) {
    if (s.kind === 'web') {
      window.open(s.target, '_blank', 'noopener')
      return
    }
    throw new Error('Apps can only be opened from the desktop version of BLOB.')
  }
  const { invoke } = await import('@tauri-apps/api/core')
  await invoke('launch', { target: s.target, kind: s.kind })
}

export async function exportBackup(data) {
  const json = JSON.stringify({ app: 'BLOB', version: 1, ...data }, null, 2)
  if (isTauri) {
    const { invoke } = await import('@tauri-apps/api/core')
    return invoke('save_backup', { json })
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'blob-backup.json'
  a.click()
  URL.revokeObjectURL(url)
  return 'your Downloads folder'
}

export async function quitApp() {
  if (!isTauri) return
  const { invoke } = await import('@tauri-apps/api/core')
  await invoke('quit_app')
}
