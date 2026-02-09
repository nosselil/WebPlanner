import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  console.warn('[Supabase] VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing. Account sync disabled.')
}

export const supabase = url && anonKey ? createClient(url, anonKey) : null

// Admin: match by UUID and/or email. Set in .env or use defaults.
// For RLS policies (fix-allowlist-rls.sql): use the admin's UUID from Supabase → Authentication → Users
export const ADMIN_UID = import.meta.env.VITE_ADMIN_UID || '2deac368-7fdc-46bd-aee4-229481564d45'
export const ADMIN_EMAIL = import.meta.env.VITE_ADMIN_EMAIL || 'adminwissem@admin.com'

export type PlannerData = {
  todos: unknown[]
  lists: unknown[]
  saved: unknown[]
  timerRests: unknown[]
  projects?: unknown[]
  chatMessages?: { role: 'user' | 'assistant'; content: string }[]
  exportedAt?: string
}

const STORAGE_KEYS = {
  todos: 'planner-todos',
  lists: 'planner-lists',
  saved: 'planner-saved',
  timerRests: 'planner-timer-rests',
  projects: 'planner-projects',
  chatMessages: 'planner-chat-messages',
} as const

export function getPlannerDataFromStorage(): PlannerData {
  return {
    todos: JSON.parse(localStorage.getItem(STORAGE_KEYS.todos) || '[]'),
    lists: JSON.parse(localStorage.getItem(STORAGE_KEYS.lists) || '[]'),
    saved: JSON.parse(localStorage.getItem(STORAGE_KEYS.saved) || '[]'),
    timerRests: JSON.parse(localStorage.getItem(STORAGE_KEYS.timerRests) || '[]'),
    projects: JSON.parse(localStorage.getItem(STORAGE_KEYS.projects) || '[]'),
    chatMessages: JSON.parse(localStorage.getItem(STORAGE_KEYS.chatMessages) || '[]'),
    exportedAt: new Date().toISOString(),
  }
}

export function writePlannerDataToStorage(data: PlannerData) {
  if (Array.isArray(data.todos)) localStorage.setItem(STORAGE_KEYS.todos, JSON.stringify(data.todos))
  if (Array.isArray(data.lists)) localStorage.setItem(STORAGE_KEYS.lists, JSON.stringify(data.lists))
  if (Array.isArray(data.saved)) localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(data.saved))
  if (Array.isArray(data.timerRests)) localStorage.setItem(STORAGE_KEYS.timerRests, JSON.stringify(data.timerRests))
  if (Array.isArray(data.projects)) localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(data.projects))
  if (Array.isArray(data.chatMessages)) localStorage.setItem(STORAGE_KEYS.chatMessages, JSON.stringify(data.chatMessages))
}

/** True if payload has at least one todo, list, saved item, timer rest, project, or chat message. */
export function hasPlannerContent(data: PlannerData): boolean {
  const todos = Array.isArray(data.todos) ? data.todos.length : 0
  const lists = Array.isArray(data.lists) ? data.lists.length : 0
  const saved = Array.isArray(data.saved) ? data.saved.length : 0
  const timerRests = Array.isArray(data.timerRests) ? data.timerRests.length : 0
  const projects = Array.isArray(data.projects) ? data.projects.length : 0
  const chat = Array.isArray(data.chatMessages) ? data.chatMessages.length : 0
  return todos > 0 || lists > 0 || saved > 0 || timerRests > 0 || projects > 0 || chat > 0
}

export async function pullPlannerData(): Promise<{ data: PlannerData | null; error: string | null }> {
  if (!supabase) return { data: null, error: null }
  const { data: { session } } = await supabase.auth.getSession()
  const userId = session?.user?.id
  if (!userId) return { data: null, error: null }
  const { data, error } = await supabase
    .from('planner_data')
    .select('data')
    .eq('user_id', userId)
    .single()
  if (error) {
    if (error.code === 'PGRST116') return { data: null, error: null } // no row = no data yet
    console.error('[Supabase] pull error', error)
    return { data: null, error: error.message }
  }
  if (!data?.data) return { data: null, error: null }
  return { data: data.data as PlannerData, error: null }
}

export async function pushPlannerData(payload: PlannerData): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }
  const { data: { session } } = await supabase.auth.getSession()
  const user = session?.user
  if (!user?.id) return { error: 'Not signed in' }
  const { error } = await supabase
    .from('planner_data')
    .upsert(
      { user_id: user.id, data: payload, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    )
  if (error) console.error('[Supabase] push error', error)
  return { error: error?.message ?? null }
}

export async function isSectionAllowed(section: string): Promise<boolean> {
  if (!supabase) return false
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  const { data, error } = await supabase
    .from('section_allowlist')
    .select('id')
    .eq('user_id', user.id)
    .eq('section', section)
    .maybeSingle()
  if (error) {
    console.error('[Supabase] isSectionAllowed error', error)
    return false
  }
  return !!data
}

export async function isSectionLocked(section: string): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase
    .from('section_lock_state')
    .select('locked')
    .eq('section', section)
    .maybeSingle()
  if (error) {
    console.error('[Supabase] isSectionLocked error', error)
    return false
  }
  return data?.locked === true
}

export async function getSectionsAccess(userId: string | null): Promise<Record<string, boolean>> {
  if (!supabase) return {}
  const locks = await getSectionsLockState()
  const result: Record<string, boolean> = {}
  for (const s of LOCKABLE_SECTIONS) {
    const row = locks.find((l) => l.section === s)
    if (!row?.locked) {
      result[s] = true
      continue
    }
    if (!userId) {
      result[s] = false
      continue
    }
    const { data } = await supabase
      .from('section_allowlist')
      .select('id')
      .eq('user_id', userId)
      .eq('section', s)
      .maybeSingle()
    result[s] = !!data
  }
  return result
}

export async function getSectionsLockState(): Promise<{ section: string; locked: boolean }[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('section_lock_state')
    .select('section, locked')
  if (error) {
    console.error('[Supabase] getSectionsLockState error', error)
    return []
  }
  return (data ?? []) as { section: string; locked: boolean }[]
}

export async function setSectionLocked(section: string, locked: boolean): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }
  const { error } = await supabase
    .from('section_lock_state')
    .upsert({ section, locked }, { onConflict: 'section' })
  if (error) console.error('[Supabase] setSectionLocked error', error)
  return { error: error?.message ?? null }
}

export async function addToAllowlist(userId: string, section: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }
  const { error } = await supabase
    .from('section_allowlist')
    .upsert({ user_id: userId, section }, { onConflict: 'user_id,section' })
  if (error) console.error('[Supabase] addToAllowlist error', error)
  return { error: error?.message ?? null }
}

export async function getAllowlist(): Promise<{ user_id: string; section: string; created_at: string }[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('section_allowlist')
    .select('user_id, section, created_at')
    .order('created_at', { ascending: false })
  if (error) {
    console.error('[Supabase] getAllowlist error', error)
    return []
  }
  return (data ?? []) as { user_id: string; section: string; created_at: string }[]
}

export async function removeFromAllowlist(userId: string, section: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase not configured' }
  const { error } = await supabase
    .from('section_allowlist')
    .delete()
    .eq('user_id', userId)
    .eq('section', section)
  if (error) console.error('[Supabase] removeFromAllowlist error', error)
  return { error: error?.message ?? null }
}

// All section IDs (match App tabs)
export const LOCKABLE_SECTIONS = ['todo', 'timer', 'lists', 'saver', 'projects', 'chat'] as const

export const SECTION_LABELS: Record<string, string> = {
  todo: 'To-Do',
  timer: 'Timer',
  lists: 'Lists',
  saver: 'Saver',
  projects: 'Projects',
  chat: 'Chat',
}

// Analytics (table: analytics_events, see supabase/analytics.sql)
export type AnalyticsEventRow = {
  id: number
  user_id: string
  email: string | null
  wallet_or_id: string | null
  event_type: string
  section: string | null
  created_at: string
}

export async function trackAnalyticsEvent(params: {
  userId: string
  email?: string | null
  walletOrId?: string | null
  eventType: 'visit' | 'section_view'
  section?: string | null
}): Promise<void> {
  if (!supabase) return
  const { userId, email, walletOrId, eventType, section } = params
  await supabase.from('analytics_events').insert({
    user_id: userId,
    email: email ?? null,
    wallet_or_id: walletOrId ?? null,
    event_type: eventType,
    section: section ?? null,
  })
}

export async function getAnalyticsEvents(): Promise<{ data: AnalyticsEventRow[]; error: string | null }> {
  if (!supabase) return { data: [], error: 'Supabase not configured' }
  const { data, error } = await supabase
    .from('analytics_events')
    .select('id, user_id, email, wallet_or_id, event_type, section, created_at')
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) return { data: [], error: error.message }
  return { data: (data ?? []) as AnalyticsEventRow[], error: null }
}
