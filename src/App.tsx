import { useState, useCallback, useRef, useEffect } from 'react'
import TodoList from './components/TodoList'
import Timer from './components/Timer'
import ListMaker from './components/ListMaker'
import Saver from './components/Saver'
import Project from './components/Project'
import Chat, { type Message } from './components/Chat'
import AdminDashboard from './components/AdminDashboard'
import {
  supabase,
  ADMIN_UID,
  ADMIN_EMAIL,
  getPlannerDataFromStorage,
  writePlannerDataToStorage,
  pullPlannerData,
  pushPlannerData,
  getSectionsAccess,
  hasPlannerContent,
  trackAnalyticsEvent,
} from './lib/supabase'
import './App.css'

const CHAT_STORAGE_KEY = 'planner-chat-messages'
const WALLET_STORAGE_PREFIX = 'planner-wallet-'

function loadChatFromStorage(): Message[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

type Tab = 'todo' | 'timer' | 'lists' | 'saver' | 'projects' | 'chat'

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('todo')
  const [focusListId, setFocusListId] = useState<string | null>(null)
  const [chatMessages, setChatMessages] = useState<Message[]>(loadChatFromStorage)
  const [authUser, setAuthUser] = useState<{ email?: string; id: string; wallet?: string } | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authMode, setAuthMode] = useState<'default' | 'signin' | 'signup'>('default')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [sectionAllowed, setSectionAllowed] = useState<Record<string, boolean>>({})
  const [upgradeStatus, setUpgradeStatus] = useState<'none' | 'success' | 'error'>('none')
  const [isPro, setIsPro] = useState(false)
  const hasPulledRef = useRef(false)
  const walletSyncToSupabaseRef = useRef(false)
  const walletCacheRef = useRef<Record<string, string>>({})
  const analyticsVisitSentRef = useRef(false)

  const isAdmin = !!(authUser && (authUser.id === ADMIN_UID || authUser.email === ADMIN_EMAIL))
  // Only show "Signed in as <email>" when user has a real email (e.g. added to wallet); wallet-only shows address only
  const hasRealEmail = !!(authUser?.email && authUser.email.includes('@'))
  const displayWallet = authUser && !hasRealEmail
    ? (authUser.wallet ?? (typeof localStorage !== 'undefined' ? localStorage.getItem(WALLET_STORAGE_PREFIX + authUser.id) : null) ?? walletCacheRef.current[authUser.id] ?? null)
    : null
  const authDisplay = authUser
    ? (hasRealEmail ? authUser.email! : (displayWallet ?? authUser.id.slice(0, 8) + '…'))
    : ''

  const setTab = (tab: Tab) => {
    if (sectionAllowed[tab] === false) return
    setActiveTab(tab)
    if (tab !== 'lists') setFocusListId(null)
  }

  const onNavigateToList = useCallback((listId: string) => {
    setActiveTab('lists')
    setFocusListId(listId)
  }, [])

  const onFocusApplied = useCallback(() => setFocusListId(null), [])

  const importInputRef = useRef<HTMLInputElement>(null)
  const settingsTriggerRef = useRef<HTMLDivElement>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    if (!settingsOpen) return
    const close = (e: MouseEvent) => {
      if (settingsTriggerRef.current?.contains(e.target as Node)) return
      setSettingsOpen(false)
    }
    document.addEventListener('click', close, { capture: true })
    return () => document.removeEventListener('click', close, { capture: true })
  }, [settingsOpen])

  // Detect Stripe upgrade result from URL (e.g. ?upgrade=success)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const upgrade = params.get('upgrade')
      if (upgrade === 'success') {
        setUpgradeStatus('success')
        setIsPro(true)
      } else if (upgrade === 'cancel') {
        setUpgradeStatus('error')
      }
    } catch {
      // ignore
    }
  }, [])

  // Persist chat to localStorage when it changes
  useEffect(() => {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chatMessages))
  }, [chatMessages])

  // Analytics: track visit once per session when user logs in (non-admin)
  useEffect(() => {
    if (!authUser || isAdmin || analyticsVisitSentRef.current) return
    analyticsVisitSentRef.current = true
    const walletOrId = hasRealEmail ? null : (displayWallet ?? authUser.id.slice(0, 8) + '…')
    trackAnalyticsEvent({
      userId: authUser.id,
      email: authUser.email ?? null,
      walletOrId,
      eventType: 'visit',
    })
  }, [authUser, isAdmin, hasRealEmail, displayWallet])

  // Analytics: track which section/tool the user views
  useEffect(() => {
    if (!authUser || isAdmin) return
    const walletOrId = hasRealEmail ? null : (displayWallet ?? authUser.id.slice(0, 8) + '…')
    trackAnalyticsEvent({
      userId: authUser.id,
      email: authUser.email ?? null,
      walletOrId,
      eventType: 'section_view',
      section: activeTab,
    })
  }, [activeTab, authUser, isAdmin, hasRealEmail, displayWallet])

  // Supabase auth: listen for session and pull data on first load when logged in
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false)
      return
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user?.id) {
        setAuthUser(null)
      } else {
        const u = session.user
        const idData = u.identities?.[0]?.identity_data as Record<string, unknown> | undefined
        let wallet = (
          u.user_metadata?.wallet_address ??
          u.user_metadata?.address ??
          u.user_metadata?.wallet ??
          idData?.address ??
          idData?.wallet_address ??
          idData?.public_key ??
          (idData && typeof (idData as Record<string, string>).wallet === 'string' ? (idData as Record<string, string>).wallet : undefined) ??
          (typeof u.email === 'string' && !u.email?.includes('@') ? u.email : undefined)
        ) as string | undefined
        const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(WALLET_STORAGE_PREFIX + u.id) : null
        if (wallet) localStorage.setItem(WALLET_STORAGE_PREFIX + u.id, wallet)
        else if (stored) wallet = stored
        if (!wallet) wallet = walletCacheRef.current[u.id]
        if (wallet) walletCacheRef.current[u.id] = wallet
        setAuthUser({ email: u.email ?? undefined, id: u.id, wallet })
      }
      setAuthLoading(false)
      // Remove auth tokens from URL after email confirmation / sign-in (clean address bar)
      if (window.location.hash.includes('access_token') || window.location.hash.includes('refresh_token')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    })
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.user?.id) {
        setAuthUser(null)
      } else {
        const u = session.user
        const idData = u.identities?.[0]?.identity_data as Record<string, unknown> | undefined
        let wallet = (
          u.user_metadata?.wallet_address ??
          u.user_metadata?.address ??
          u.user_metadata?.wallet ??
          idData?.address ??
          idData?.wallet_address ??
          idData?.public_key ??
          (idData && typeof (idData as Record<string, string>).wallet === 'string' ? (idData as Record<string, string>).wallet : undefined) ??
          (typeof u.email === 'string' && !u.email?.includes('@') ? u.email : undefined)
        ) as string | undefined
        const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(WALLET_STORAGE_PREFIX + u.id) : null
        if (wallet) localStorage.setItem(WALLET_STORAGE_PREFIX + u.id, wallet)
        else if (stored) wallet = stored
        if (!wallet) wallet = walletCacheRef.current[u.id]
        if (wallet) walletCacheRef.current[u.id] = wallet
        setAuthUser({ email: u.email ?? undefined, id: u.id, wallet })
      }
      setAuthLoading(false)
      if (window.location.hash.includes('access_token') || window.location.hash.includes('refresh_token')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  // When logged in (non-admin), pull once per "visit". Only overwrite local when server has real data; else push local so DB keeps it.
  useEffect(() => {
    if (!supabase || !authUser || isAdmin) return
    if (sessionStorage.getItem('planner-sync-pulled') === '1') return
    hasPulledRef.current = true
    sessionStorage.setItem('planner-sync-pulled', '1')
    pullPlannerData().then(({ data, error }) => {
      if (error) {
        sessionStorage.removeItem('planner-sync-pulled')
        setSyncError(`Could not load your data: ${error}`)
        return
      }
      setSyncError(null)
      const local = getPlannerDataFromStorage()
      if (data && hasPlannerContent(data)) {
        writePlannerDataToStorage(data)
        window.location.reload()
      } else {
        // Server has no row or empty data: push local so DB has it and we never overwrite user data with empty
        pushPlannerData({ ...local, exportedAt: new Date().toISOString() }).then(({ error: pushErr }) => {
          if (pushErr) setSyncError(pushErr)
        })
      }
    })
  }, [authUser, isAdmin])

  // Persist wallet to Supabase user_metadata when we have it (e.g. from localStorage) so it's saved server-side
  useEffect(() => {
    const client = supabase
    if (!client || !authUser?.wallet || !authUser?.id || isAdmin || walletSyncToSupabaseRef.current) return
    walletSyncToSupabaseRef.current = true
    client.auth.getSession().then(({ data: { session } }) => {
      const u = session?.user
      if (!u || u.user_metadata?.wallet_address === authUser?.wallet) return
      client.auth.updateUser({
        data: { ...u.user_metadata, wallet_address: authUser!.wallet!, address: authUser!.wallet! },
      }).then(({ error }) => {
        if (error) console.warn('[Auth] Could not save wallet to Supabase:', error.message)
      })
    })
  }, [authUser?.id, authUser?.wallet, isAdmin])

  // Check section lock/allowlist for all sections (non-admin users)
  useEffect(() => {
    if (isAdmin) return
    getSectionsAccess(authUser?.id ?? null).then(setSectionAllowed)
  }, [authUser?.id, isAdmin])

  // Check if user is PRO (has a 'pro' row in section_allowlist)
  useEffect(() => {
    if (!supabase || !authUser) {
      setIsPro(false)
      return
    }
    supabase
      .from('section_allowlist')
      .select('id')
      .eq('user_id', authUser.id)
      .eq('section', 'pro')
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          console.warn('[Auth] could not check pro status', error.message)
          return
        }
        setIsPro(!!data)
      })
  }, [authUser?.id])

  // Redirect away if user is on a locked section they can't access
  useEffect(() => {
    if (sectionAllowed[activeTab] === false) {
      const firstAllowed = (['todo', 'timer', 'lists', 'saver', 'projects', 'chat'] as Tab[]).find((t) => sectionAllowed[t] !== false)
      setActiveTab(firstAllowed ?? 'todo')
    }
  }, [activeTab, sectionAllowed])

  // Auto-sync: push immediately on login, then every 5s and on tab hide. No pull/reload on tab visible so user stays on current tab.
  useEffect(() => {
    if (!supabase || !authUser || isAdmin) return
    const push = () => {
      const payload = { ...getPlannerDataFromStorage(), chatMessages, exportedAt: new Date().toISOString() }
      pushPlannerData(payload).then(({ error }) => {
        if (error) setSyncError(error)
        else setSyncError(null)
      })
    }
    push()
    const interval = setInterval(push, 5_000)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') push()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [authUser, isAdmin, chatMessages])

  const handleSignInWithWeb3 = async (chain: 'ethereum' | 'solana') => {
    if (!supabase) return
    setAuthError(null)
    const statement = 'Sign in to Planner to sync your data across devices.'
    try {
      let walletAddress: string | undefined
      if (chain === 'solana') {
        const win = window as unknown as {
          solana?: { connect?: () => Promise<unknown>; publicKey?: { toString: () => string } }
          phantom?: { connect: () => Promise<unknown>; publicKey: { toString: () => string } }
        }
        const wallet = win.phantom ?? win.solana
        if (wallet?.connect) {
          await wallet.connect()
        }
        walletAddress = wallet?.publicKey?.toString()
      } else {
        const eth = window as unknown as { ethereum?: { request?: (args: { method: string }) => Promise<string[]> } }
        const accounts = await eth.ethereum?.request?.({ method: 'eth_requestAccounts' })
        walletAddress = accounts?.[0]
      }
      const url = window.location.href
      let creds: Parameters<typeof supabase.auth.signInWithWeb3>[0]
      if (chain === 'ethereum') {
        creds = { chain: 'ethereum', statement, options: { url } }
      } else {
        const win = window as unknown as {
          solana?: {
            signMessage?: (msg: Uint8Array, enc?: string) => Promise<Uint8Array>
            publicKey?: { toBase58?: () => string; toString?: () => string }
          }
        }
        const raw = win.solana
        if (raw?.signMessage && raw?.publicKey) {
          const pk = raw.publicKey
          const wallet =
            typeof pk.toBase58 === 'function'
              ? raw
              : { ...raw, publicKey: { toBase58: () => (typeof pk.toString === 'function' ? pk.toString() : String(pk)) } }
          creds = { chain: 'solana', statement, options: { url }, wallet: wallet as Parameters<typeof supabase.auth.signInWithWeb3>[0] extends { wallet?: infer W } ? W : never }
        } else {
          creds = { chain: 'solana', statement, options: { url } }
        }
      }
      const { data, error } = await supabase.auth.signInWithWeb3(creds)
      if (error) setAuthError(error.message)
      else if (data?.session && data.user) {
        const u = data.user
        const id = u.id
        const email = u.email ?? undefined
        const fromSession = (
          u.user_metadata?.wallet_address ??
          u.user_metadata?.address ??
          u.identities?.[0]?.identity_data?.address ??
          u.identities?.[0]?.identity_data?.public_key
        ) as string | undefined
        const wallet = fromSession ?? walletAddress
        // Cache and persist BEFORE setSession so onAuthStateChange and later events never wipe the wallet
        if (wallet) {
          walletCacheRef.current[id] = wallet
          try { localStorage.setItem(WALLET_STORAGE_PREFIX + id, wallet) } catch { /* ignore */ }
        }
        await supabase.auth.setSession(data.session)
        if (wallet) {
          const { error: updateErr } = await supabase.auth.updateUser({
            data: { ...u.user_metadata, wallet_address: wallet, address: wallet },
          })
          if (updateErr) console.warn('[Auth] Could not save wallet to Supabase:', updateErr.message)
        }
        setAuthUser({ email, id, wallet })
        setAuthMode('default')
        const payload = { ...getPlannerDataFromStorage(), exportedAt: new Date().toISOString() }
        const { error: pushErr } = await pushPlannerData(payload)
        if (pushErr) setSyncError(pushErr)
        else setSyncError(null)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Wallet sign-in failed'
      if (msg.includes('No compatible') || msg.includes('window.ethereum') || msg.includes('window.solana')) {
        setAuthError(`Install a ${chain} wallet (e.g. ${chain === 'ethereum' ? 'MetaMask' : 'Phantom'}) and try again.`)
      } else if (msg.includes('422') || msg.includes('Web3 provider')) {
        setAuthError('Web3 auth not enabled. Enable it in Supabase → Authentication → Providers → Web3.')
      } else {
        setAuthError(msg)
      }
    }
  }

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    if (!supabase) {
      setAuthError('Account sync not configured')
      return
    }
    const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword })
    if (error) {
      setAuthError(error.message)
      return
    }
    setAuthMode('default')
    setAuthEmail('')
    setAuthPassword('')
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    if (!supabase) {
      setAuthError('Account sync not configured')
      return
    }
    const { data, error } = await supabase.auth.signUp({ email: authEmail, password: authPassword })
    if (error) {
      setAuthError(error.message)
      return
    }
    setAuthMode('default')
    setAuthEmail('')
    setAuthPassword('')
    setSettingsOpen(false)
    if (!data.session) {
      alert('Check your email to confirm your account, then sign in.')
    }
  }

  const handleSignOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setAuthMode('default')
    hasPulledRef.current = false
    sessionStorage.removeItem('planner-sync-pulled')
    walletSyncToSupabaseRef.current = false
    try {
      if (authUser?.id) localStorage.removeItem(WALLET_STORAGE_PREFIX + authUser.id)
    } catch { /* ignore */ }
    // Clear all planner data so signed-out view is empty (data lives in account only when signed in)
    localStorage.removeItem('planner-todos')
    localStorage.removeItem('planner-lists')
    localStorage.removeItem('planner-saved')
    localStorage.removeItem('planner-timer-rests')
    localStorage.removeItem('planner-projects')
    localStorage.removeItem('planner-chat-messages')
    setChatMessages([])
    setIsPro(false)
    setSettingsOpen(false)
    window.location.reload()
  }

  const handleUpgradeToPro = async () => {
    if (!authUser) {
      setAuthError('Sign in to upgrade.')
      return
    }
    setAuthError(null)
    try {
      const res = await fetch('/.netlify/functions/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: authUser.id,
          email: authUser.email,
          origin: window.location.origin,
        }),
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(text || 'Could not start checkout.')
      }
      const { url } = await res.json()
      if (url) {
        window.location.href = url
      } else {
        throw new Error('No checkout URL returned.')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upgrade failed.'
      setAuthError(msg)
    }
  }

  const exportAllData = () => {
    const data = {
      todos: JSON.parse(localStorage.getItem('planner-todos') || '[]'),
      lists: JSON.parse(localStorage.getItem('planner-lists') || '[]'),
      saved: JSON.parse(localStorage.getItem('planner-saved') || '[]'),
      timerRests: JSON.parse(localStorage.getItem('planner-timer-rests') || '[]'),
      projects: JSON.parse(localStorage.getItem('planner-projects') || '[]'),
      chatMessages,
      exportedAt: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `planner-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const importData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result as string)
        if (Array.isArray(data.todos)) localStorage.setItem('planner-todos', JSON.stringify(data.todos))
        if (Array.isArray(data.lists)) localStorage.setItem('planner-lists', JSON.stringify(data.lists))
        if (Array.isArray(data.saved)) localStorage.setItem('planner-saved', JSON.stringify(data.saved))
        if (Array.isArray(data.timerRests)) localStorage.setItem('planner-timer-rests', JSON.stringify(data.timerRests))
        if (Array.isArray(data.projects)) localStorage.setItem('planner-projects', JSON.stringify(data.projects))
        if (Array.isArray(data.chatMessages)) localStorage.setItem('planner-chat-messages', JSON.stringify(data.chatMessages))
        window.location.reload()
      } catch {
        alert('Invalid backup file.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  if (authUser && isAdmin) {
  return (
      <div className="app">
        <AdminDashboard onSignOut={handleSignOut} userId={authUser?.id} />
      </div>
    )
  }

  return (
    <div className="app">
      <header className="header">
        <h1 className="logo">
          <button
            type="button"
            className="logo-btn"
            onClick={() => setTab('todo')}
            aria-label="Go to To-Do"
          >
            <img src="/plannerlog.png" alt="Planner" className="logo-img" />
          </button>
        </h1>
        <nav className="nav">
          {(['todo', 'timer', 'lists', 'saver', 'projects', 'chat'] as Tab[]).map((tab) => {
            const locked = sectionAllowed[tab] === false
            const label = { todo: 'To-Do', timer: 'Timer', lists: 'Lists', saver: 'Saver', projects: 'Projects', chat: 'Chat' }[tab]
            return (
              <button
                key={tab}
                type="button"
                className={`nav-btn ${activeTab === tab ? 'active' : ''} ${locked ? 'locked' : ''}`}
                onClick={() => setTab(tab)}
                disabled={locked}
                title={locked ? 'Section is locked — sign in with an allowed account' : undefined}
                aria-label={locked ? `${label} (locked)` : label}
              >
                {label}
                {locked && (
                  <svg className="nav-btn-lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                )}
              </button>
            )
          })}
        </nav>
      </header>
      <main className="main">
        {activeTab === 'todo' && <TodoList onNavigateToList={onNavigateToList} />}
        {activeTab === 'timer' && <Timer />}
        {activeTab === 'lists' && (
          <ListMaker focusListId={focusListId} onFocusApplied={onFocusApplied} />
        )}
        {activeTab === 'saver' && <Saver />}
        {activeTab === 'projects' && <Project />}
        {activeTab === 'chat' && (
          <Chat
            messages={chatMessages}
            setMessages={setChatMessages}
          />
        )}
      </main>
      <div ref={settingsTriggerRef} className={`settings-trigger ${settingsOpen ? 'settings-open' : ''}`}>
        <button
          type="button"
          className="export-btn"
          title="Data options (Export / Import)"
          aria-label="Data options (Export / Import)"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((o) => !o)}
        >
          <svg className="export-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
        <div className="settings-popup" role="menu">
          {!supabase && (
            <p className="settings-sync-hint">Account sync is not configured.</p>
          )}
          {supabase && (
            <>
              {!authLoading && authMode === 'default' && !authUser && (
                <>
                  <button type="button" className="settings-popup-btn" onClick={() => { setAuthMode('signin'); setAuthError(null); }}>
                    Sign in
                  </button>
                  <button type="button" className="settings-popup-btn" onClick={() => { setAuthMode('signup'); setAuthError(null); }}>
                    Sign up
                  </button>
                </>
              )}
              {authMode === 'default' && authUser && (
                <>
                  <p className="settings-popup-email">Signed in as {authDisplay}</p>
                  {(isPro || upgradeStatus === 'success') && (
                    <p
                      className="settings-pro-label"
                      style={{ color: '#f5c518', fontWeight: 600 }}
                    >
                      You are now PRO
                    </p>
                  )}
                  {syncError && (
                    <p className="settings-auth-error" role="alert">
                      {syncError}
                    </p>
                  )}
                  <p className="settings-sync-hint">Data is saved to your account automatically every few seconds.</p>
                  {false && !(isPro || upgradeStatus === 'success') && (
                    <button
                      type="button"
                      className="settings-popup-btn"
                      onClick={handleUpgradeToPro}
                    >
                      Upgrade to Pro
                    </button>
                  )}
                  <button type="button" className="settings-popup-btn" onClick={exportAllData}>
                    Export JSON
                  </button>
                  <label className="settings-popup-btn settings-popup-label">
                    Import data
                    <input
                      ref={importInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={importData}
                      className="settings-popup-file"
                    />
                  </label>
                  <button type="button" className="settings-popup-btn" onClick={handleSignOut}>
                    Sign out
                  </button>
                </>
              )}
              {(authMode === 'signin' || authMode === 'signup') && (
                <>
                  <form className="settings-auth-form" onSubmit={authMode === 'signin' ? handleSignIn : handleSignUp}>
                    <input
                      id="settings-auth-email"
                      type="email"
                      inputMode="email"
                      placeholder="Email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="settings-auth-input"
                      required
                      autoComplete="email"
                      autoCapitalize="off"
                    />
                    <input
                      id="settings-auth-password"
                      type="password"
                      placeholder="Password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="settings-auth-input"
                      required
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    />
                    {authError && (
                      <p className="settings-auth-error" role="alert">
                        {authError}
                      </p>
                    )}
                    {authMode === 'signin' && (
                      <p className="settings-auth-hint">Use the same email and password you used to sign up (after verifying email).</p>
                    )}
                    <div className="settings-auth-actions">
                      <button type="submit" className="settings-popup-btn">
                        {authMode === 'signin' ? 'Sign in' : 'Sign up'}
                      </button>
                      <button type="button" className="settings-popup-btn" onClick={() => { setAuthMode('default'); setAuthError(null); setAuthEmail(''); setAuthPassword(''); }}>
                        Cancel
                      </button>
                    </div>
                  </form>
                  {authMode === 'signin' && (
                    <>
                      <p className="settings-popup-divider">or sign in with wallet</p>
                      <div className="settings-web3-row">
                        <button type="button" className="settings-popup-btn" onClick={() => handleSignInWithWeb3('ethereum')}>
                          Ethereum
                        </button>
                        <button type="button" className="settings-popup-btn" onClick={() => handleSignInWithWeb3('solana')}>
                          Solana
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default App
