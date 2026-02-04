# Allowlist-Only Sections

## 1. Supabase: Add user to allowlist

```sql
INSERT INTO public.section_allowlist (user_id, section) VALUES ('USER_UUID', 'section_id');
```

Get UUID: **Authentication → Users** → copy UUID.

---

## 2. Frontend: New allowlist section

1. Create component (e.g. copy `Test.tsx` → `MySection.tsx`, change storage key).
2. Add tab to `App.tsx`:
   - `type Tab = ... | 'mysection'`
   - Nav button + `{activeTab === 'mysection' && <MySection />}`
3. Add allowlist check:
   - State: `const [mySectionAllowed, setMySectionAllowed] = useState<boolean | null>(null)`
   - Effect: `isSectionAllowed('mysection').then(setMySectionAllowed)`
   - Button: `disabled={!mySectionAllowed}` `className={...${!mySectionAllowed ? 'locked' : ''}}`
   - Lock icon when `!mySectionAllowed`
   - `setTab`: `if (tab === 'mysection' && !mySectionAllowed) return`
   - Redirect: `if (activeTab === 'mysection' && mySectionAllowed === false) setActiveTab('todo')`

---

## 3. Unlock section for everybody

Remove allowlist logic from that section:

- Delete `mySectionAllowed` state, effect, redirect effect.
- Remove `disabled`, `locked` class, lock icon from the nav button.
- Remove `if (tab === 'mysection' && !mySectionAllowed) return` from `setTab`.

Section is now public. (Supabase rows in `section_allowlist` can stay; they're ignored.)
