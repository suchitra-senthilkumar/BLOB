import { useEffect, useMemo, useRef, useState } from 'react'
import * as store from './store'
import { defaultData, uid } from './defaults'

const ALL = '__all'
const FAV = '__fav'
const RECENT = '__recent'

function faviconFor(url) {
  try {
    return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`
  } catch {
    return null
  }
}

function Icon({ s }) {
  const [broken, setBroken] = useState(false)
  const icon = (s.icon || '').trim()
  if (icon && !/^(https?:|data:)/.test(icon)) return <span className="icon-emoji">{icon}</span>
  const src = icon || (s.kind === 'web' ? faviconFor(s.target) : null)
  if (src && !broken) return <img src={src} alt="" onError={() => setBroken(true)} />
  if (s.kind === 'app') return <span className="icon-emoji">🧩</span>
  return <span className="icon-letter">{s.name.slice(0, 1).toUpperCase()}</span>
}

function ShortcutForm({ initial, categories, onSave, onCancel }) {
  const [f, setF] = useState(initial)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = (e) => {
    e.preventDefault()
    let target = f.target.trim()
    if (f.kind === 'web' && !/^[a-z]+:\/\//i.test(target)) target = 'https://' + target
    onSave({ ...f, name: f.name.trim(), target })
  }
  return (
    <div className="modal-backdrop" onMouseDown={onCancel}>
      <form className="modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{initial.isNew ? 'Add shortcut' : 'Edit shortcut'}</h2>
        <div className="seg">
          <button type="button" className={f.kind === 'web' ? 'on' : ''} onClick={() => setF({ ...f, kind: 'web' })}>
            Website
          </button>
          <button type="button" className={f.kind === 'app' ? 'on' : ''} onClick={() => setF({ ...f, kind: 'app' })}>
            Desktop app
          </button>
        </div>
        <label>
          Name
          <input required autoFocus value={f.name} onChange={set('name')} placeholder="e.g. GitHub" />
        </label>
        <label>
          {f.kind === 'web' ? 'Website address' : 'App path (.exe)'}
          <input
            required
            value={f.target}
            onChange={set('target')}
            placeholder={f.kind === 'web' ? 'github.com' : 'C:\\Program Files\\App\\app.exe'}
          />
          {f.kind === 'app' && (
            <small>Tip: right-click the app in File Explorer → "Copy as path", then paste here.</small>
          )}
        </label>
        <label>
          Note <span className="muted">(optional: what it's for, which email you used…)</span>
          <textarea
            rows={2}
            value={f.note || ''}
            onChange={set('note')}
            placeholder="Datasets for ML, signed up with college mail"
          />
        </label>
        <label>
          Category
          <select value={f.category_id} onChange={set('category_id')}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Icon <span className="muted">(optional: an emoji or an image link)</span>
          <input value={f.icon || ''} onChange={set('icon')} placeholder="🚀" />
        </label>
        <label className="check">
          <input type="checkbox" checked={f.favorite} onChange={set('favorite')} /> Add to favorites
        </label>
        <div className="modal-actions">
          <button type="button" className="ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary">
            Save
          </button>
        </div>
      </form>
    </div>
  )
}

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [view, setView] = useState(ALL)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [renaming, setRenaming] = useState(null)
  const [toast, setToast] = useState(null)
  const drag = useRef(null)
  const fileInput = useRef(null)

  useEffect(() => {
    store.loadData().then(setData).catch((e) => showToast('Could not load data: ' + e))
  }, [])

  const showToast = (msg) => {
    setToast(msg)
    clearTimeout(showToast.t)
    showToast.t = setTimeout(() => setToast(null), 3500)
  }

  const categories = data?.categories ?? []
  const shortcuts = data?.shortcuts ?? []
  const catName = (id) => categories.find((c) => c.id === id)?.name ?? ''

  const visible = useMemo(() => {
    let list = shortcuts
    const q = query.trim().toLowerCase()
    if (q) {
      return list.filter((s) => s.name.toLowerCase().includes(q) || s.target.toLowerCase().includes(q) || (s.note || '').toLowerCase().includes(q))
    }
    if (view === FAV) list = list.filter((s) => s.favorite)
    else if (view === RECENT)
      return list
        .filter((s) => s.last_opened)
        .sort((a, b) => b.last_opened - a.last_opened)
        .slice(0, 12)
    else if (view !== ALL) list = list.filter((s) => s.category_id === view)
    return [...list].sort((a, b) => a.position - b.position)
  }, [shortcuts, view, query])

  // ---------- mutations ----------
  const putShortcut = async (s) => {
    setData((d) => {
      const exists = d.shortcuts.some((x) => x.id === s.id)
      return { ...d, shortcuts: exists ? d.shortcuts.map((x) => (x.id === s.id ? s : x)) : [...d.shortcuts, s] }
    })
    await store.saveShortcut(s)
  }

  const open = async (s) => {
    try {
      await store.launch(s)
      putShortcut({ ...s, last_opened: Date.now() })
    } catch (e) {
      showToast(String(e?.message ?? e))
    }
  }

  const startAdd = () => {
    if (categories.length === 0) return showToast('Create a category first.')
    const catId = categories.some((c) => c.id === view) ? view : categories[0].id
    setEditing({
      isNew: true,
      id: uid(),
      name: '',
      target: '',
      kind: 'web',
      icon: '',
      note: '',
      category_id: catId,
      favorite: view === FAV,
      position: 0,
      last_opened: null,
    })
  }

  const saveEdit = async (f) => {
    const { isNew, ...s } = f
    const old = shortcuts.find((x) => x.id === s.id)
    if (isNew || old?.category_id !== s.category_id) {
      s.position = shortcuts.filter((x) => x.category_id === s.category_id).length
    }
    setEditing(null)
    await putShortcut(s)
  }

  const removeShortcut = async (s) => {
    if (!confirm(`Delete "${s.name}"?`)) return
    setData((d) => ({ ...d, shortcuts: d.shortcuts.filter((x) => x.id !== s.id) }))
    await store.deleteShortcut(s.id)
  }

  const addCategory = async () => {
    const name = prompt('New category name')?.trim()
    if (!name) return
    const c = { id: uid(), name, position: categories.length }
    setData((d) => ({ ...d, categories: [...d.categories, c] }))
    await store.saveCategory(c)
    setView(c.id)
  }

  const renameCategory = async (c, name) => {
    setRenaming(null)
    name = name.trim()
    if (!name || name === c.name) return
    const updated = { ...c, name }
    setData((d) => ({ ...d, categories: d.categories.map((x) => (x.id === c.id ? updated : x)) }))
    await store.saveCategory(updated)
  }

  const removeCategory = async (c) => {
    const n = shortcuts.filter((s) => s.category_id === c.id).length
    if (!confirm(`Delete "${c.name}"${n ? ` and its ${n} shortcut${n > 1 ? 's' : ''}` : ''}?`)) return
    setData((d) => ({
      categories: d.categories.filter((x) => x.id !== c.id),
      shortcuts: d.shortcuts.filter((s) => s.category_id !== c.id),
    }))
    if (view === c.id) setView(ALL)
    await store.deleteCategory(c.id)
  }

  // ---------- drag & drop ----------
  // Drag a card onto another card (inside a category) to reorder,
  // or onto a category in the sidebar to move it there.
  const reorderShortcuts = async (dragId, overId) => {
    const dragged = shortcuts.find((s) => s.id === dragId)
    const over = shortcuts.find((s) => s.id === overId)
    if (!dragged || !over || dragged.id === over.id) return
    const catId = over.category_id
    const list = shortcuts
      .filter((s) => s.category_id === catId && s.id !== dragId)
      .sort((a, b) => a.position - b.position)
    list.splice(list.findIndex((s) => s.id === overId), 0, { ...dragged, category_id: catId })
    const changed = list.map((s, i) => ({ ...s, position: i }))
    setData((d) => ({ ...d, shortcuts: d.shortcuts.map((s) => changed.find((c) => c.id === s.id) ?? s) }))
    for (const s of changed) await store.saveShortcut(s)
  }

  const moveToCategory = async (dragId, catId) => {
    const s = shortcuts.find((x) => x.id === dragId)
    if (!s || s.category_id === catId) return
    await putShortcut({ ...s, category_id: catId, position: shortcuts.filter((x) => x.category_id === catId).length })
    showToast(`Moved "${s.name}" to ${catName(catId)}`)
  }

  const reorderCategories = async (dragId, overId) => {
    if (dragId === overId) return
    const list = categories.filter((c) => c.id !== dragId)
    list.splice(list.findIndex((c) => c.id === overId), 0, categories.find((c) => c.id === dragId))
    const changed = list.map((c, i) => ({ ...c, position: i }))
    setData((d) => ({ ...d, categories: changed }))
    for (const c of changed) await store.saveCategory(c)
  }

  const dropOnCategory = (c) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.type === 'shortcut') moveToCategory(d.id, c.id)
    else reorderCategories(d.id, c.id)
  }

  const canReorderCards = categories.some((c) => c.id === view) && !query

  // ---------- backup / restore / reset ----------
  const backup = async () => {
    setMenuOpen(false)
    try {
      const where = await store.exportBackup(data)
      showToast(`Backup saved to ${where}`)
    } catch (e) {
      showToast('Backup failed: ' + e)
    }
  }

  const restore = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      if (!Array.isArray(parsed.categories) || !Array.isArray(parsed.shortcuts)) throw new Error('not a BLOB backup')
      const next = { categories: parsed.categories, shortcuts: parsed.shortcuts }
      await store.replaceAll(next)
      setData(next)
      setView(ALL)
      showToast('Backup restored ✨')
    } catch (err) {
      showToast('Could not restore: ' + (err.message ?? err))
    }
  }

  const reset = async () => {
    setMenuOpen(false)
    if (!confirm('Reset everything to the default shortcuts? Your changes will be lost.')) return
    const fresh = defaultData()
    await store.replaceAll(fresh)
    setData(fresh)
    setView(ALL)
    showToast('Reset to defaults')
  }

  if (!data) return <div className="loading">Waking up BLOB…</div>

  const title = query
    ? `Results for "${query}"`
    : view === ALL
    ? 'All shortcuts'
    : view === FAV
    ? 'Favorites'
    : view === RECENT
    ? 'Recently opened'
    : catName(view)

  return (
    <div className="dash">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-blob" />
          <span>BLOB</span>
        </div>
        <nav>
          {[
            [ALL, '🏠', 'All'],
            [FAV, '⭐', 'Favorites'],
            [RECENT, '🕘', 'Recent'],
          ].map(([id, emoji, label]) => (
            <button key={id} className={`nav-item ${view === id && !query ? 'active' : ''}`} onClick={() => { setView(id); setQuery('') }}>
              <span>{emoji}</span> {label}
            </button>
          ))}
          <div className="nav-heading">
            Categories
            <button className="icon-btn" title="New category" onClick={addCategory}>
              +
            </button>
          </div>
          {categories.map((c) => (
            <div
              key={c.id}
              className={`nav-item cat ${view === c.id && !query ? 'active' : ''}`}
              draggable={renaming !== c.id}
              onDragStart={() => (drag.current = { type: 'category', id: c.id })}
              onDragOver={(e) => e.preventDefault()}
              onDragEnter={(e) => e.currentTarget.classList.add('drop')}
              onDragLeave={(e) => e.currentTarget.classList.remove('drop')}
              onDrop={(e) => {
                e.currentTarget.classList.remove('drop')
                dropOnCategory(c)
              }}
              onClick={() => { setView(c.id); setQuery('') }}
            >
              {renaming === c.id ? (
                <input
                  className="rename"
                  autoFocus
                  defaultValue={c.name}
                  onClick={(e) => e.stopPropagation()}
                  onBlur={(e) => renameCategory(c, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.target.blur()
                    if (e.key === 'Escape') setRenaming(null)
                  }}
                />
              ) : (
                <>
                  <span className="cat-name">{c.name}</span>
                  <span className="count">{shortcuts.filter((s) => s.category_id === c.id).length}</span>
                  <span className="cat-tools">
                    <button className="icon-btn" title="Rename" onClick={(e) => { e.stopPropagation(); setRenaming(c.id) }}>
                      ✎
                    </button>
                    <button className="icon-btn" title="Delete" onClick={(e) => { e.stopPropagation(); removeCategory(c) }}>
                      ×
                    </button>
                  </span>
                </>
              )}
            </div>
          ))}
        </nav>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="search">
            <span>🔍</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your tools…" />
            {query && (
              <button className="icon-btn" onClick={() => setQuery('')}>
                ×
              </button>
            )}
          </div>
          <button className="primary" onClick={startAdd}>
            + Add shortcut
          </button>
          <div className="menu-wrap">
            <button className="ghost square" title="Settings" onClick={() => setMenuOpen((v) => !v)}>
              ⚙
            </button>
            {menuOpen && (
              <div className="menu" onMouseLeave={() => setMenuOpen(false)}>
                <button onClick={backup}>Back up data</button>
                <button onClick={() => { setMenuOpen(false); fileInput.current.click() }}>Restore from backup</button>
                <button onClick={reset}>Reset to default</button>
                {store.isTauri && (
                  <button className="danger" onClick={store.quitApp}>
                    Quit BLOB
                  </button>
                )}
              </div>
            )}
            <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={restore} />
          </div>
        </header>

        <h1>{title}</h1>
        {canReorderCards && visible.length > 1 && <p className="hint">Drag cards to reorder, or drop them on another category.</p>}
        {!canReorderCards && visible.length > 0 && <p className="hint">Drag a card onto a category to move it.</p>}

        {visible.length === 0 ? (
          <div className="empty">
            <div className="brand-blob big" />
            <p>
              {query
                ? 'Nothing matches that search.'
                : view === FAV
                ? 'Star a shortcut to see it here.'
                : view === RECENT
                ? 'Tools you open will show up here.'
                : 'No shortcuts here yet.'}
            </p>
            {!query && view !== RECENT && view !== FAV && (
              <button className="primary" onClick={startAdd}>
                + Add shortcut
              </button>
            )}
          </div>
        ) : (
          <div className="grid">
            {visible.map((s) => (
              <div
                key={s.id}
                className="card"
                draggable
                onDragStart={() => (drag.current = { type: 'shortcut', id: s.id })}
                onDragOver={(e) => canReorderCards && e.preventDefault()}
                onDrop={() => {
                  const d = drag.current
                  drag.current = null
                  if (d?.type === 'shortcut') reorderShortcuts(d.id, s.id)
                }}
                onClick={() => open(s)}
                title={s.note ? `${s.note}\n\n${s.target}` : s.target}
              >
                <div className="card-icon">
                  <Icon s={s} />
                </div>
                <div className="card-name">{s.name}</div>
                {s.note && <div className="card-note">{s.note}</div>}
                <div className="card-sub">{view === ALL || view === FAV || view === RECENT || query ? catName(s.category_id) : s.kind === 'app' ? 'App' : 'Website'}</div>
                <button
                  className={`star ${s.favorite ? 'on' : ''}`}
                  title={s.favorite ? 'Remove from favorites' : 'Add to favorites'}
                  onClick={(e) => { e.stopPropagation(); putShortcut({ ...s, favorite: !s.favorite }) }}
                >
                  {s.favorite ? '★' : '☆'}
                </button>
                <div className="card-tools">
                  <button className="icon-btn" title="Edit" onClick={(e) => { e.stopPropagation(); setEditing({ ...s }) }}>
                    ✎
                  </button>
                  <button className="icon-btn" title="Delete" onClick={(e) => { e.stopPropagation(); removeShortcut(s) }}>
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {editing && (
        <ShortcutForm initial={editing} categories={categories} onSave={saveEdit} onCancel={() => setEditing(null)} />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
