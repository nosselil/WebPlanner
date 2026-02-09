import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import './Saver.css'

const CATEGORY_DEFS = [
  { id: 'maps', label: 'Maps', icon: '🗺️', helper: 'Locations, routes, neighborhoods' },
  { id: 'files', label: 'Files', icon: '📁', helper: 'Documents and uploads' },
  { id: 'clipboard', label: 'Clipboard', icon: '📋', helper: 'Snippets to reuse later' },
  { id: 'towatch', label: 'To watch', icon: '📺', helper: 'Videos, shows, films to watch' },
  { id: 'forlater', label: 'For later', icon: '⏳', helper: 'Items to revisit' },
  { id: 'hidden', label: 'Hidden', icon: '🙈', helper: 'Hide from main view' },
] as const

type CategoryId = (typeof CATEGORY_DEFS)[number]['id']
type SavedCategory = CategoryId | null

const URL_REGEX = /^https?:\/\/[^\s]+/

export interface SavedItem {
  id: string
  type: 'text' | 'link' | 'file'
  content: string
  name?: string
  mimeType?: string
  createdAt: number
  category?: SavedCategory
}

const STORAGE_KEY = 'planner-saved'
const MAX_FILE_SIZE = 2 * 1024 * 1024 // 2MB for localStorage

function loadSaved(): SavedItem[] {
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    return s ? JSON.parse(s) : []
  } catch {
    return []
  }
}

function saveToStorage(items: SavedItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

function hasPlannerDragData(dt: DataTransfer | null) {
  if (!dt?.types) return false
  const types = Array.from(dt.types as ArrayLike<string>)
  return types.includes('application/x-planner-item')
}

function Saver() {
  const [items, setItems] = useState<SavedItem[]>(loadSaved)
  const [input, setInput] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null)
  const [draggingItemId, setDraggingItemId] = useState<string | null>(null)
  const [categoryHover, setCategoryHover] = useState<CategoryId | null>(null)
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | null>(null)
  const [hiddenUnlocked, setHiddenUnlocked] = useState(false)
  const [showHiddenPasswordPrompt, setShowHiddenPasswordPrompt] = useState(false)
  const [hiddenPassword, setHiddenPassword] = useState('')
  const [hiddenPasswordError, setHiddenPasswordError] = useState<string | null>(null)
  const [authUser, setAuthUser] = useState<{ email?: string } | null>(null)
  const copyFeedbackTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getUser().then(({ data: { user } }) => {
      setAuthUser(user ? { email: user.email ?? undefined } : null)
    })
  }, [])

  useEffect(() => {
    saveToStorage(items)
  }, [items])

  const addItem = useCallback((item: SavedItem) => {
    setItems((prev) => [item, ...prev])
  }, [])

  const saveFromInput = () => {
    const trimmed = input.trim()
    if (!trimmed) return
    const type = URL_REGEX.test(trimmed) ? 'link' : 'text'
    addItem({
      id: crypto.randomUUID(),
      type,
      content: trimmed,
      createdAt: Date.now(),
    })
    setInput('')
  }

  const handleFile = useCallback(
    async (file: File) => {
      if (file.size > MAX_FILE_SIZE) {
        alert(`File too large (max ${MAX_FILE_SIZE / 1024 / 1024}MB). Try a smaller file.`)
        return
      }
      const reader = new FileReader()
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1]
        addItem({
          id: crypto.randomUUID(),
          type: 'file',
          content: base64,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          createdAt: Date.now(),
        })
      }
      reader.readAsDataURL(file)
    },
    [addItem]
  )

  const handlePaste = (e: React.ClipboardEvent) => {
    const files = e.clipboardData?.files
    if (files?.length) {
      e.preventDefault()
      for (const file of Array.from(files)) {
        handleFile(file)
      }
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (hasPlannerDragData(e.dataTransfer)) return
    const files = e.dataTransfer?.files
    const text = e.dataTransfer?.getData('text/plain')
    if (files?.length) {
      for (const file of Array.from(files)) {
        handleFile(file)
      }
    } else if (text?.trim()) {
      const lines = text.split(/\r?\n/).map((t) => t.trim()).filter(Boolean)
      for (const line of lines) {
        const type = URL_REGEX.test(line) ? 'link' : 'text'
        addItem({
          id: crypto.randomUUID(),
          type,
          content: line,
          createdAt: Date.now(),
        })
      }
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (hasPlannerDragData(e.dataTransfer)) return
    setIsDragging(true)
  }

  const handleDragLeave = () => setIsDragging(false)

  const showCopyFeedback = (message: string) => {
    if (copyFeedbackTimeout.current) clearTimeout(copyFeedbackTimeout.current)
    setCopyFeedback(message)
    copyFeedbackTimeout.current = setTimeout(() => setCopyFeedback(null), 2000)
  }

  const copyToClipboard = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content)
      showCopyFeedback('Text has been copied')
    } catch {
      showCopyFeedback('Could not copy')
    }
  }

  const downloadFile = (item: SavedItem) => {
    if (item.type !== 'file' || !item.name) return
    const binary = atob(item.content)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    const blob = new Blob([bytes], { type: item.mimeType || 'application/octet-stream' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = item.name
    a.click()
    URL.revokeObjectURL(url)
  }

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  const assignCategory = (id: string, category: SavedCategory) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, category } : item)),
    )
  }

  const handleItemDragStart = (e: React.DragEvent, id: string) => {
    if (!e.dataTransfer) return
    e.dataTransfer.setData('application/x-planner-item', id)
    e.dataTransfer.effectAllowed = 'move'
    setDraggingItemId(id)
  }

  const handleItemDragEnd = () => {
    setDraggingItemId(null)
  }

  const handleCategoryDragOver = (e: React.DragEvent, category: CategoryId) => {
    if (!hasPlannerDragData(e.dataTransfer)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setCategoryHover(category)
  }

  const handleCategoryDragLeave = (category: CategoryId) => {
    setCategoryHover((prev) => (prev === category ? null : prev))
  }

  const handleCategoryDrop = (e: React.DragEvent, category: CategoryId) => {
    if (!hasPlannerDragData(e.dataTransfer)) return
    e.preventDefault()
    const id = e.dataTransfer.getData('application/x-planner-item')
    if (id) assignCategory(id, category)
    setCategoryHover(null)
    setDraggingItemId(null)
  }

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryId, number> = {
      maps: 0,
      files: 0,
      clipboard: 0,
      towatch: 0,
      forlater: 0,
      hidden: 0,
    }
    for (const item of items) {
      if (item.category && counts[item.category] !== undefined) {
        counts[item.category] += 1
      }
    }
    return counts
  }, [items])

  const getCategoryLabel = (category: SavedCategory) =>
    category ? CATEGORY_DEFS.find((cat) => cat.id === category)?.label ?? null : null

  const handleCategoryCardClick = (category: CategoryId) => {
    if (category === 'hidden') {
      if (categoryFilter === 'hidden') {
        setCategoryFilter(null)
        return
      }
      if (!authUser) {
        showCopyFeedback('Sign in to access Hidden')
        return
      }
      if (!authUser.email) {
        showCopyFeedback('Hidden requires email sign-in')
        return
      }
      if (hiddenUnlocked) {
        setCategoryFilter('hidden')
        return
      }
      setShowHiddenPasswordPrompt(true)
      setHiddenPassword('')
      setHiddenPasswordError(null)
      return
    }
    setCategoryFilter((prev) => (prev === category ? null : category))
  }

  const handleHiddenPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabase || !authUser?.email || !hiddenPassword.trim()) return
    setHiddenPasswordError(null)
    const { error } = await supabase.auth.signInWithPassword({
      email: authUser.email,
      password: hiddenPassword.trim(),
    })
    if (error) {
      setHiddenPasswordError('Wrong password')
      return
    }
    setHiddenUnlocked(true)
    setShowHiddenPasswordPrompt(false)
    setHiddenPassword('')
    setCategoryFilter('hidden')
  }

  const displayedItems = useMemo(() => {
    if (categoryFilter === 'hidden') {
      if (!hiddenUnlocked) return []
      return items.filter((item) => item.category === 'hidden')
    }
    if (categoryFilter) {
      return items.filter((item) => item.category === categoryFilter)
    }
    return items.filter((item) => item.category !== 'hidden')
  }, [items, categoryFilter, hiddenUnlocked])

  const handleItemClick = async (item: SavedItem) => {
    if (item.type === 'file') {
      downloadFile(item)
    } else {
      await copyToClipboard(item.content)
    }
  }

  return (
    <div className="saver">
      {copyFeedback && <div className="saver-toast">{copyFeedback}</div>}
      <div
        className={`saver-drop-zone ${isDragging ? 'dragging' : ''}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <textarea
          className="saver-input"
          placeholder="Paste text, links, or files... Press Enter to save."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              saveFromInput()
            }
          }}
          rows={2}
        />
        <button className="btn-add" onClick={saveFromInput}>
          Save
        </button>
      </div>

      <section className="saver-categories">
        <div className="saver-category-header-row">
          <h3>Categories</h3>
          <p>Drag any saved card onto a category to tag it.</p>
        </div>
        <div className="saver-category-scroll-wrapper">
          <div className="saver-category-grid">
          {CATEGORY_DEFS.map((cat) => (
            <div
              key={cat.id}
              role="button"
              tabIndex={0}
              className={`saver-category-card ${categoryHover === cat.id ? 'hover' : ''} ${categoryFilter === cat.id ? 'active' : ''}`}
              onDragOver={(e) => handleCategoryDragOver(e, cat.id)}
              onDragLeave={() => handleCategoryDragLeave(cat.id)}
              onDrop={(e) => handleCategoryDrop(e, cat.id)}
              onClick={() => handleCategoryCardClick(cat.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleCategoryCardClick(cat.id)
                }
              }}
              aria-pressed={categoryFilter === cat.id}
              aria-label={`Filter by ${cat.label}. Click to ${categoryFilter === cat.id ? 'show all' : 'filter'}.`}
            >
              <div className="saver-category-card-header">
                <span className="saver-category-icon">{cat.icon}</span>
                <span className="saver-category-label">{cat.label}</span>
              </div>
              <span className="saver-category-count">{categoryCounts[cat.id]} tagged</span>
            </div>
          ))}
          </div>
        </div>
      </section>

      {showHiddenPasswordPrompt && (
        <div className="saver-hidden-prompt-overlay" role="dialog" aria-labelledby="hidden-prompt-title">
          <div className="saver-hidden-prompt">
            <h3 id="hidden-prompt-title">Enter your account password</h3>
            <p className="saver-hidden-prompt-hint">Required to view Hidden items</p>
            <form onSubmit={handleHiddenPasswordSubmit}>
              <input
                type="password"
                className="saver-hidden-password-input"
                placeholder="Password"
                value={hiddenPassword}
                onChange={(e) => setHiddenPassword(e.target.value)}
                autoFocus
                autoComplete="current-password"
              />
              {hiddenPasswordError && (
                <p className="saver-hidden-password-error" role="alert">{hiddenPasswordError}</p>
              )}
              <div className="saver-hidden-prompt-actions">
                <button type="submit" className="btn-add">Unlock</button>
                <button
                  type="button"
                  className="saver-hidden-prompt-cancel"
                  onClick={() => {
                    setShowHiddenPasswordPrompt(false)
                    setHiddenPassword('')
                    setHiddenPasswordError(null)
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <section className="saver-saved">
        <h2 className="saver-section-title">Saved</h2>
        <ul className="saver-items">
          {displayedItems.map((item) => (
            <li
              key={item.id}
              className={`saver-item ${draggingItemId === item.id ? 'dragging' : ''}`}
              draggable
              onDragStart={(e) => handleItemDragStart(e, item.id)}
              onDragEnd={handleItemDragEnd}
            >
              <button
                className="saver-item-btn"
                onClick={() => handleItemClick(item)}
                title={
                  item.type === 'file'
                    ? 'Click to download'
                    : 'Click to copy to clipboard'
                }
              >
                {item.category && (
                  <span className={`saver-item-badge category-${item.category}`}>
                    {getCategoryLabel(item.category)}
                    <button
                      type="button"
                      className="saver-item-badge-remove"
                      onClick={(e) => {
                        e.stopPropagation()
                        assignCategory(item.id, null)
                      }}
                      aria-label="Remove category"
                    >
                      ×
                    </button>
                  </span>
                )}
                <span className="saver-item-type">
                  {item.type === 'file' ? '📄' : item.type === 'link' ? '🔗' : '📝'}
                </span>
                <span className="saver-item-content">
                  {item.type === 'file' ? item.name : item.content}
                </span>
              </button>
              <button
                className="saver-item-remove"
                onClick={(e) => {
                  e.stopPropagation()
                  removeItem(item.id)
                }}
                aria-label="Remove"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        {displayedItems.length === 0 && (
          <p className="saver-empty">
            {categoryFilter
              ? `No items tagged "${CATEGORY_DEFS.find((c) => c.id === categoryFilter)?.label ?? categoryFilter}".`
              : 'Nothing saved yet. Paste or drop something above.'}
          </p>
        )}
      </section>
    </div>
  )
}

export default Saver
