import { useState, useEffect, useRef } from 'react'
import './ListMaker.css'

export interface ListItem {
  id: string
  text: string
}

export interface SavedList {
  id: string
  name: string
  items: ListItem[]
}

const STORAGE_KEY = 'planner-lists'

function loadLists(): SavedList[] {
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    return s ? JSON.parse(s) : []
  } catch {
    return []
  }
}

function saveLists(lists: SavedList[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lists))
}

interface ListMakerProps {
  focusListId?: string | null
  onFocusApplied?: () => void
}

function ListMaker({ focusListId, onFocusApplied }: ListMakerProps) {
  const [lists, setLists] = useState<SavedList[]>(loadLists)
  const [activeListId, setActiveListId] = useState<string | null>(
    lists[0]?.id ?? null
  )
  const [newListName, setNewListName] = useState('')
  const [newItemText, setNewItemText] = useState('')
  const [copyFeedback, setCopyFeedback] = useState(false)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const copyFeedbackTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    saveLists(lists)
  }, [lists])

  useEffect(() => {
    if (lists.length > 0 && !activeListId) {
      setActiveListId(lists[0].id)
    }
  }, [lists, activeListId])

  useEffect(() => {
    if (focusListId && lists.some((l) => l.id === focusListId)) {
      setActiveListId(focusListId)
      onFocusApplied?.()
    }
  }, [focusListId, lists, onFocusApplied])

  const activeList = lists.find((l) => l.id === activeListId)

  const addList = () => {
    const name = newListName.trim() || 'Untitled'
    const list: SavedList = {
      id: crypto.randomUUID(),
      name,
      items: [],
    }
    setLists([...lists, list])
    setActiveListId(list.id)
    setNewListName('')
  }

  const removeList = (id: string) => {
    setLists(lists.filter((l) => l.id !== id))
    if (activeListId === id) {
      setActiveListId(lists.find((l) => l.id !== id)?.id ?? null)
    }
  }

  const addItem = () => {
    const text = newItemText.trim()
    if (!text || !activeListId) return
    const lines = text.split(/\r?\n/).map((t) => t.trim()).filter(Boolean)
    if (lines.length === 0) return
    const items: ListItem[] = lines.map((line) => ({
      id: crypto.randomUUID(),
      text: line,
    }))
    setLists(
      lists.map((l) =>
        l.id === activeListId
          ? { ...l, items: [...l.items, ...items] }
          : l
      )
    )
    setNewItemText('')
  }

  const updateItemText = (itemId: string, text: string) => {
    const t = text.trim()
    if (t && activeListId) {
      setLists(
        lists.map((l) =>
          l.id === activeListId
            ? {
                ...l,
                items: l.items.map((i) =>
                  i.id === itemId ? { ...i, text: t } : i
                ),
              }
            : l
        )
      )
    }
    setEditingItemId(null)
  }

  const removeItem = (itemId: string) => {
    if (!activeListId) return
    setLists(
      lists.map((l) =>
        l.id === activeListId
          ? { ...l, items: l.items.filter((i) => i.id !== itemId) }
          : l
      )
    )
  }

  const reorderItems = (fromIndex: number, toIndex: number) => {
    if (!activeListId || fromIndex === toIndex) return
    setLists(
      lists.map((l) => {
        if (l.id !== activeListId) return l
        const next = [...l.items]
        const [removed] = next.splice(fromIndex, 1)
        next.splice(toIndex, 0, removed)
        return { ...l, items: next }
      })
    )
  }

  const handleItemDragStart = (e: React.DragEvent, id: string) => {
    setDraggingId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
  }

  const handleItemDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleItemDragEnd = () => {
    setDraggingId(null)
  }

  const handleItemDrop = (e: React.DragEvent, dropId: string) => {
    e.preventDefault()
    if (!activeList) return
    const fromIndex = activeList.items.findIndex(
      (i) => i.id === e.dataTransfer.getData('text/plain')
    )
    const toIndex = activeList.items.findIndex((i) => i.id === dropId)
    if (fromIndex >= 0 && toIndex >= 0) reorderItems(fromIndex, toIndex)
    setDraggingId(null)
  }

  const copyAllListItems = async () => {
    if (!activeList || activeList.items.length === 0) return
    const text = activeList.items
      .map((item) => `• ${item.text}`)
      .join('\n')
    try {
      await navigator.clipboard.writeText(text)
      if (copyFeedbackTimeout.current) clearTimeout(copyFeedbackTimeout.current)
      setCopyFeedback(true)
      copyFeedbackTimeout.current = setTimeout(() => setCopyFeedback(false), 2000)
    } catch {
      // ignore
    }
  }

  return (
    <div className="list-maker">
      {copyFeedback && <div className="list-maker-toast">List copied</div>}
      <div className="list-sidebar">
        <div className="list-input-row">
          <input
            className="list-name-input"
            placeholder="New list..."
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addList()}
          />
          <button className="btn-add" onClick={addList}>
            +
          </button>
        </div>
        <ul className="list-tabs">
          {lists.map((list) => (
            <li key={list.id}>
              <button
                className={`list-tab ${activeListId === list.id ? 'active' : ''}`}
                onClick={() => setActiveListId(list.id)}
              >
                {list.name}
              </button>
              <button
                className="list-tab-remove"
                onClick={() => removeList(list.id)}
                aria-label="Remove list"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>

      {activeList ? (
        <div className="list-content">
          <div className="list-title-row">
            <h2 className="list-title">{activeList.name}</h2>
            <button
              className="btn-copy-all"
              onClick={copyAllListItems}
              disabled={activeList.items.length === 0}
            >
              Copy all
            </button>
          </div>
          <div className="list-add-area">
            <textarea
              className="list-item-input"
              placeholder="Add items... (paste paragraphs, one per line)"
              value={newItemText}
              onChange={(e) => setNewItemText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  addItem()
                }
              }}
              rows={3}
            />
            <button className="btn-add" onClick={addItem}>
              Add
            </button>
          </div>
          <ul className="list-items">
            {activeList.items.map((item) => (
              <li
                key={item.id}
                className={`list-item-row ${draggingId === item.id ? 'dragging' : ''}`}
                draggable
                onDragStart={(e) => handleItemDragStart(e, item.id)}
                onDragOver={handleItemDragOver}
                onDragEnd={handleItemDragEnd}
                onDrop={(e) => handleItemDrop(e, item.id)}
              >
                <span className="list-marker">•</span>
                {editingItemId === item.id ? (
                  <input
                    className="list-item-text-edit"
                    defaultValue={item.text}
                    autoFocus
                    onBlur={(e) => updateItemText(item.id, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        updateItemText(item.id, (e.target as HTMLInputElement).value)
                      }
                      if (e.key === 'Escape') setEditingItemId(null)
                    }}
                  />
                ) : (
                  <span
                    className="list-item-text"
                    onClick={() => setEditingItemId(item.id)}
                  >
                    {item.text}
                  </span>
                )}
                <button
                  className="btn-remove"
                  onClick={() => removeItem(item.id)}
                  aria-label="Remove"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="list-empty">
          <p>Create a list to get started</p>
        </div>
      )}
    </div>
  )
}

export default ListMaker
