import { useState, useEffect } from 'react'
import './TodoList.css'

export interface TodoLink {
  type: 'list' | 'saved'
  id: string
  label: string
}

export interface TodoItem {
  id: string
  text: string
  done: boolean
  category?: string
  link?: TodoLink
  checklist?: { id: string; text: string; done: boolean }[]
}

const CATEGORIES = ['Tomorrow', 'Work', 'Personal', 'Errands'] as const

const STORAGE_KEY = 'planner-todos'
const LISTS_STORAGE_KEY = 'planner-lists'
const SAVED_STORAGE_KEY = 'planner-saved'

function loadTodos(): TodoItem[] {
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    return s ? JSON.parse(s) : []
  } catch {
    return []
  }
}

function saveTodos(todos: TodoItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos))
}

function loadListsForLink(): { id: string; name: string }[] {
  try {
    const s = localStorage.getItem(LISTS_STORAGE_KEY)
    const lists = s ? JSON.parse(s) : []
    return lists.map((l: { id: string; name: string }) => ({ id: l.id, name: l.name }))
  } catch {
    return []
  }
}

function loadSavedForLink(): { id: string; content: string; name?: string; type: string }[] {
  try {
    const s = localStorage.getItem(SAVED_STORAGE_KEY)
    const items = s ? JSON.parse(s) : []
    return items
      .filter((i: { category?: string }) => i.category !== 'hidden')
      .map((i: { id: string; content: string; name?: string; type: string }) => ({
        id: i.id,
        content: i.type === 'file' ? i.name : i.content,
        name: i.name,
        type: i.type,
      }))
  } catch {
    return []
  }
}

interface TodoListProps {
  onNavigateToList?: (listId: string) => void
}

function TodoList({ onNavigateToList }: TodoListProps) {
  const [todos, setTodos] = useState<TodoItem[]>(loadTodos)
  const [input, setInput] = useState('')
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number] | 'All'>('Tomorrow')
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null)
  const [editingChecklistKey, setEditingChecklistKey] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [linkTo, setLinkTo] = useState<TodoLink | null>(null)

  useEffect(() => {
    saveTodos(todos)
  }, [todos])

  const addTodo = () => {
    const t = input.trim()
    if (!t) return
    const targetCategory = filter !== 'All' ? filter : 'Tomorrow'
    setTodos([
      ...todos,
      {
        id: crypto.randomUUID(),
        text: t,
        done: false,
        category: targetCategory,
        ...(linkTo && { link: linkTo }),
      },
    ])
    setInput('')
    setLinkTo(null)
  }

  const handleLinkClick = async (link: TodoLink) => {
    if (link.type === 'list') {
      onNavigateToList?.(link.id)
    } else {
      const saved = JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) || '[]')
      const item = saved.find((i: { id: string }) => i.id === link.id)
      if (item) {
        if (item.category === 'hidden') {
          alert('This item is in Hidden. Open Saver and unlock Hidden to access it.')
          return
        }
        if (item.type === 'file' && item.name) {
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
        } else if (item.type === 'link' && /^https?:\/\//.test(item.content)) {
          window.open(item.content, '_blank')
        } else {
          await navigator.clipboard.writeText(item.content)
        }
      }
    }
  }

  const removeTodoLink = (todoId: string) => {
    setTodos(todos.map((t) => (t.id === todoId ? { ...t, link: undefined } : t)))
  }

  const listsForLink = loadListsForLink()
  const savedForLink = loadSavedForLink()

  const toggleTodo = (id: string) => {
    setTodos(todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
  }

  const toggleChecklistItem = (todoId: string, itemId: string) => {
    setTodos(
      todos.map((t) => {
        if (t.id !== todoId || !t.checklist) return t
        return {
          ...t,
          checklist: t.checklist.map((c) =>
            c.id === itemId ? { ...c, done: !c.done } : c
          ),
        }
      })
    )
  }

  const addChecklistItem = (todoId: string, text: string) => {
    if (!text.trim()) return
    setTodos(
      todos.map((t) => {
        if (t.id !== todoId) return t
        const list = t.checklist ?? []
        return {
          ...t,
          checklist: [
            ...list,
            { id: crypto.randomUUID(), text: text.trim(), done: false },
          ],
        }
      })
    )
  }

  const removeTodo = (id: string) => {
    setTodos(todos.filter((t) => t.id !== id))
  }

  const updateTodoText = (id: string, text: string) => {
    const t = text.trim()
    if (t) setTodos(todos.map((item) => (item.id === id ? { ...item, text: t } : item)))
    setEditingTodoId(null)
  }

  const updateChecklistItemText = (todoId: string, itemId: string, text: string) => {
    const t = text.trim()
    if (t) {
      setTodos(
        todos.map((item) => {
          if (item.id !== todoId || !item.checklist) return item
          return {
            ...item,
            checklist: item.checklist.map((c) =>
              c.id === itemId ? { ...c, text: t } : c
            ),
          }
        })
      )
    }
    setEditingChecklistKey(null)
  }

  const deleteAllMarked = () => {
    setTodos(todos.filter((t) => !t.done))
  }

  const markedCount = todos.filter((t) => t.done).length

  const filtered =
    filter === 'All'
      ? todos
      : todos.filter((t) => t.category === filter)

  const reorderTodos = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return
    if (filter === 'All') {
      const next = [...todos]
      const [removed] = next.splice(fromIndex, 1)
      next.splice(toIndex, 0, removed)
      setTodos(next)
    } else {
      const filteredIndices = todos
        .map((t, i) => (t.category === filter ? i : -1))
        .filter((i) => i >= 0)
      const reordered = [...filtered]
      const [removed] = reordered.splice(fromIndex, 1)
      reordered.splice(toIndex, 0, removed)
      const next = [...todos]
      reordered.forEach((item, i) => {
        next[filteredIndices[i]] = item
      })
      setTodos(next)
    }
  }

  const handleTodoDragStart = (e: React.DragEvent, id: string) => {
    setDraggingId(id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
  }

  const handleTodoDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleTodoDragEnd = () => {
    setDraggingId(null)
  }

  const handleTodoDrop = (e: React.DragEvent, dropId: string) => {
    e.preventDefault()
    const fromIndex = filtered.findIndex((t) => t.id === e.dataTransfer.getData('text/plain'))
    const toIndex = filtered.findIndex((t) => t.id === dropId)
    if (fromIndex >= 0 && toIndex >= 0) reorderTodos(fromIndex, toIndex)
    setDraggingId(null)
  }

  return (
    <div className="todo-list">
      <div className="todo-input-row">
        <input
          className="todo-input"
          placeholder="Add a task..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addTodo()}
        />
        <select
          className="todo-link-select"
          value={linkTo ? `${linkTo.type}:${linkTo.id}` : ''}
          onChange={(e) => {
            const v = e.target.value
            if (!v) {
              setLinkTo(null)
              return
            }
            const [type, id] = v.split(':', 2)
            if (type === 'list') {
              const list = listsForLink.find((l) => l.id === id)
              if (list) setLinkTo({ type: 'list', id: list.id, label: list.name })
            } else {
              const item = savedForLink.find((i) => i.id === id)
              if (item) setLinkTo({ type: 'saved', id: item.id, label: (item.content || item.name || 'Saved').slice(0, 30) })
            }
          }}
        >
          <option value="">Link to...</option>
          {listsForLink.length > 0 && (
            <optgroup label="Lists">
              {listsForLink.map((l) => (
                <option key={`list-${l.id}`} value={`list:${l.id}`}>
                  {l.name}
                </option>
              ))}
            </optgroup>
          )}
          {savedForLink.length > 0 && (
            <optgroup label="Saved">
              {savedForLink.map((i) => (
                <option key={`saved-${i.id}`} value={`saved:${i.id}`}>
                  {(i.content || i.name || 'Item').slice(0, 40)}…
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <button className="btn-add" onClick={addTodo}>
          Add
        </button>
      </div>

      <div className="todo-filters">
        <div className="todo-filters-left">
          {([...CATEGORIES, 'All'] as const).map((f) => (
            <button
              key={f}
              className={`filter-btn ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
        <button
          className="btn-delete-marked"
          onClick={deleteAllMarked}
          disabled={markedCount === 0}
        >
          Delete all marked
        </button>
      </div>

      <ul className="todo-items">
        {filtered.map((todo) => (
          <li
            key={todo.id}
            className={`todo-item ${todo.done ? 'done' : ''} ${draggingId === todo.id ? 'dragging' : ''}`}
            draggable
            onDragStart={(e) => handleTodoDragStart(e, todo.id)}
            onDragOver={handleTodoDragOver}
            onDragEnd={handleTodoDragEnd}
            onDrop={(e) => handleTodoDrop(e, todo.id)}
          >
            <div className="todo-row">
              <button
                className="todo-checkbox"
                onClick={() => toggleTodo(todo.id)}
                aria-label={todo.done ? 'Mark incomplete' : 'Mark complete'}
              >
                {todo.done ? (
                  <span className="check">✓</span>
                ) : (
                  <span className="check-empty" />
                )}
              </button>
              {editingTodoId === todo.id ? (
                <input
                  className="todo-text-edit"
                  defaultValue={todo.text}
                  autoFocus
                  onBlur={(e) => updateTodoText(todo.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      updateTodoText(todo.id, (e.target as HTMLInputElement).value)
                    }
                    if (e.key === 'Escape') setEditingTodoId(null)
                  }}
                />
              ) : (
                <span
                  className="todo-text"
                  onClick={() => setEditingTodoId(todo.id)}
                >
                  {todo.text}
                </span>
              )}
              {todo.link && (
                <span className="todo-link-badge">
                  <button
                    className="todo-link-btn"
                    onClick={() => handleLinkClick(todo.link!)}
                    title={`Click to copy ${todo.link!.type === 'list' ? 'list' : 'saved item'}`}
                  >
                    {todo.link!.type === 'list' ? '📋' : '🔗'}{' '}
                    {todo.link!.label.length > 12 ? todo.link!.label.slice(0, 12) + '…' : todo.link!.label}
                  </button>
                  <button
                    className="todo-link-remove"
                    onClick={() => removeTodoLink(todo.id)}
                    aria-label="Remove link"
                  >
                    ×
                  </button>
                </span>
              )}
              {filter === 'All' && (
                <span className="todo-category-badge">
                  {todo.category ?? '—'}
                </span>
              )}
              <button
                className="btn-remove"
                onClick={() => removeTodo(todo.id)}
                aria-label="Remove"
              >
                ×
              </button>
            </div>
            {todo.checklist && todo.checklist.length > 0 && (
              <ul className="checklist">
                {todo.checklist.map((item) => (
                  <li key={item.id} className="checklist-item">
                    <button
                      className="checklist-check"
                      onClick={() => toggleChecklistItem(todo.id, item.id)}
                    >
                      {item.done ? '✓' : '○'}
                    </button>
                    {editingChecklistKey === `${todo.id}-${item.id}` ? (
                      <input
                        className="checklist-text-edit"
                        defaultValue={item.text}
                        autoFocus
                        onBlur={(e) =>
                          updateChecklistItemText(todo.id, item.id, e.target.value)
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            updateChecklistItemText(
                              todo.id,
                              item.id,
                              (e.target as HTMLInputElement).value
                            )
                          }
                          if (e.key === 'Escape')
                            setEditingChecklistKey(null)
                        }}
                      />
                    ) : (
                      <span
                        className={`checklist-text ${item.done ? 'checklist-done' : ''}`}
                        onClick={() =>
                          setEditingChecklistKey(`${todo.id}-${item.id}`)
                        }
                      >
                        {item.text}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="checklist-add">
              <input
                placeholder="+ Add sub-task"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    addChecklistItem(todo.id, (e.target as HTMLInputElement).value)
                    ;(e.target as HTMLInputElement).value = ''
                  }
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default TodoList
