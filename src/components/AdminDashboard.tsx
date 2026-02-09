import { useState, useEffect } from 'react'
import {
  supabase,
  LOCKABLE_SECTIONS,
  SECTION_LABELS,
  getSectionsLockState,
  setSectionLocked,
  getAllowlist,
  addToAllowlist,
  removeFromAllowlist,
  getAnalyticsEvents,
  type AnalyticsEventRow,
} from '../lib/supabase'
import './AdminDashboard.css'

interface AdminDashboardProps {
  onSignOut: () => void
  userId?: string
}

function AdminDashboard({ onSignOut, userId }: AdminDashboardProps) {
  const [lockState, setLockState] = useState<Record<string, boolean>>({})
  const [allowlist, setAllowlist] = useState<{ user_id: string; section: string; created_at: string }[]>([])
  const [addUserId, setAddUserId] = useState('')
  const [addSection, setAddSection] = useState('all')
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [analytics, setAnalytics] = useState<AnalyticsEventRow[]>([])
  const [analyticsError, setAnalyticsError] = useState<string | null>(null)

  const load = async () => {
    if (!supabase) return
    const [locks, list] = await Promise.all([getSectionsLockState(), getAllowlist()])
    const map: Record<string, boolean> = {}
    for (const s of LOCKABLE_SECTIONS) {
      map[s] = locks.find((l) => l.section === s)?.locked ?? false
    }
    setLockState(map)
    setAllowlist(list)
  }

  const loadAnalytics = async () => {
    const { data, error } = await getAnalyticsEvents()
    if (error) setAnalyticsError(error)
    else {
      setAnalyticsError(null)
      setAnalytics(data)
    }
  }

  useEffect(() => {
    load()
    loadAnalytics()
  }, [])

  const showMessage = (msg: string) => {
    setMessage(msg)
    setTimeout(() => setMessage(null), 3000)
  }

  const handleToggleLock = async (section: string) => {
    const next = !lockState[section]
    setLoading(true)
    const { error } = await setSectionLocked(section, next)
    setLoading(false)
    if (error) {
      showMessage(`Error: ${error}`)
      load()
    } else {
      setLockState((prev) => ({ ...prev, [section]: next }))
      showMessage(`${SECTION_LABELS[section] ?? section} is now ${next ? 'locked' : 'unlocked'}`)
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const uid = addUserId.trim()
    if (!uid) return
    setLoading(true)
    if (addSection === 'all') {
      let err: string | null = null
      for (const section of LOCKABLE_SECTIONS) {
        const { error } = await addToAllowlist(uid, section)
        if (error) err = error
      }
      setLoading(false)
      if (err) showMessage(`Error: ${err}`)
      else {
        setAddUserId('')
        showMessage('Added to all sections')
        load()
      }
    } else {
      const { error } = await addToAllowlist(uid, addSection)
      setLoading(false)
      if (error) showMessage(`Error: ${error}`)
      else {
        setAddUserId('')
        showMessage('Added to allowlist')
        load()
      }
    }
  }

  const handleRemove = async (userId: string, section: string) => {
    setLoading(true)
    const { error } = await removeFromAllowlist(userId, section)
    setLoading(false)
    if (error) showMessage(`Error: ${error}`)
    else {
      showMessage('Removed from allowlist')
      load()
    }
  }

  return (
    <div className="admin">
      <header className="admin-header">
        <h1>Admin</h1>
        <div className="admin-header-actions">
          {userId && (
            <code className="admin-user-id" title={`Your user ID: ${userId} — copy this and use it in RLS policies if add-to-allowlist fails`}>
              {userId.slice(0, 8)}…
            </code>
          )}
          <button type="button" className="admin-signout" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </header>

      {message && <div className="admin-toast">{message}</div>}

      <section className="admin-section">
        <h2>Section locks</h2>
        <p className="admin-hint">Locked sections require allowlist. Unlocked = everyone can access.</p>
        <div className="admin-lock-list">
          {LOCKABLE_SECTIONS.map((section) => (
            <div key={section} className="admin-lock-row">
              <span className="admin-lock-label">{SECTION_LABELS[section] ?? section}</span>
              <button
                type="button"
                className={`admin-toggle ${lockState[section] ? 'locked' : ''}`}
                onClick={() => handleToggleLock(section)}
                disabled={loading}
              >
                {lockState[section] ? 'Locked' : 'Unlocked'}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="admin-section">
        <h2>Add to allowlist</h2>
        <p className="admin-hint">User UUID from Authentication → Users. Section must be locked for allowlist to apply.</p>
        <form onSubmit={handleAdd} className="admin-add-form">
          <input
            type="text"
            placeholder="User UUID"
            value={addUserId}
            onChange={(e) => setAddUserId(e.target.value)}
            className="admin-input"
          />
          <select value={addSection} onChange={(e) => setAddSection(e.target.value)} className="admin-select">
            <option value="all">All sections</option>
            {LOCKABLE_SECTIONS.map((s) => (
              <option key={s} value={s}>
                {SECTION_LABELS[s] ?? s}
              </option>
            ))}
          </select>
          <button type="submit" className="admin-btn" disabled={loading}>
            Add
          </button>
        </form>
      </section>

      <section className="admin-section">
        <h2>Allowlist</h2>
        <ul className="admin-list">
          {allowlist.map((row, i) => (
            <li key={`${row.user_id}-${row.section}-${i}`} className="admin-list-row">
              <span className="admin-list-user">{row.user_id}</span>
              <span className="admin-list-section">{SECTION_LABELS[row.section] ?? row.section}</span>
              <button
                type="button"
                className="admin-remove"
                onClick={() => handleRemove(row.user_id, row.section)}
                disabled={loading}
                aria-label="Remove"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        {allowlist.length === 0 && <p className="admin-empty">No entries</p>}
      </section>

      <section className="admin-section">
        <h2>Analytics</h2>
        <p className="admin-hint">Visits and section usage (last 500 events). Run supabase/analytics.sql if the table does not exist.</p>
        {analyticsError && <p className="admin-auth-error">{analyticsError}</p>}
        {!analyticsError && analytics.length > 0 && (
          <>
            <div className="admin-analytics-stats">
              <div className="admin-stat">
                <span className="admin-stat-value">{new Set(analytics.map((e) => e.user_id)).size}</span>
                <span className="admin-stat-label">Unique users</span>
              </div>
              <div className="admin-stat">
                <span className="admin-stat-value">{analytics.filter((e) => e.event_type === 'visit').length}</span>
                <span className="admin-stat-label">Visits</span>
              </div>
              <div className="admin-stat">
                <span className="admin-stat-value">{analytics.filter((e) => e.event_type === 'section_view').length}</span>
                <span className="admin-stat-label">Section views</span>
              </div>
            </div>
            <div className="admin-analytics-sections">
              {LOCKABLE_SECTIONS.map((section) => {
                const count = analytics.filter((e) => e.event_type === 'section_view' && e.section === section).length
                if (count === 0) return null
                return (
                  <span key={section} className="admin-section-badge">
                    {SECTION_LABELS[section] ?? section}: {count}
                  </span>
                )
              })}
            </div>
            <div className="admin-analytics-table-wrap">
              <table className="admin-analytics-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>User (email or id)</th>
                    <th>Event</th>
                    <th>Section</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.slice(0, 100).map((e) => (
                    <tr key={e.id}>
                      <td>{new Date(e.created_at).toLocaleString()}</td>
                      <td>{e.email ?? e.wallet_or_id ?? e.user_id.slice(0, 8) + '…'}</td>
                      <td>{e.event_type}</td>
                      <td>{e.section ? (SECTION_LABELS[e.section] ?? e.section) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {!analyticsError && analytics.length === 0 && <p className="admin-empty">No analytics events yet.</p>}
      </section>
    </div>
  )
}

export default AdminDashboard
