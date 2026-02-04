# Agent That "Does" Your Todos — Design & How It Counts

## Does "user adds todos → agent does them" count for the hackathon?

**Yes.** The hackathon wants an **agent that autonomously takes actions** and **Solana skill/action** in the build. Here’s the fit:

- **User** adds todos (some are things the agent *can* do: digital or Solana actions).
- **Agent** runs (on "Run agent" or on a schedule), reads undone todos, **decides** which ones it can execute, **executes** them (e.g. save link, add to list, **commit on Solana**, **pay SOL**), and **marks those todos done**.
- **Solana** is in the loop: e.g. "Commit to finishing report by Friday" → agent creates an on-chain commitment (user signs); "Send 0.01 SOL to X" → agent prepares transfer (user signs).

So: **agent = the thing that “does” the todo** by performing the action. That’s agentic, and if some of those actions are on Solana, it satisfies “Solana skill/action.”

We **cannot** have the agent literally "call the dentist" or "buy milk" — but we **can** have it do **agent-executable** todos: in-app actions (save link, add to list) and **Solana actions** (commit, pay, mint). That’s enough to count and to win.

---

## What is "Claude agents" / "clawd agents"?

You likely mean **Claude** (Anthropic). Claude has:

- **Tool use (function calling)** in the API: you define tools (e.g. `add_saved`, `commit_on_solana`), Claude chooses when to call them and with what arguments.
- **Agent SDK** for more autonomous, multi-step behavior (subagents, background tasks).

For "agent does the todos" we have two options:

1. **Use Claude API** with tool use: one Netlify function, Claude gets undone todos + planner context, has tools like `mark_todo_done`, `add_saved`, `create_commitment` (returns Solana tx for user to sign). Good for "agentic" narrative and strong tool use.
2. **Keep DeepSeek** and use **structured output**: same flow, but we ask the model to return JSON like `{ completedTodoIds, actions: [{ type, payload }] }` and we execute those actions server- or client-side. No formal "tools" in the API, but same behavior.

Both count. If you want to say "powered by Claude agents" in the hackathon, use (1). If you want to ship fast with what you have, use (2).

---

## Which todos can the agent "do"?

Only **agent-executable** ones. Two ways to define them:

### Option A: Explicit "agent action" on the todo

Add an optional field to the todo, e.g.:

- `agentAction?: 'save_link' | 'add_to_list' | 'commit_solana' | 'pay_sol' | 'mint_achievement'`
- `agentPayload?: { url?, listId?, deadline?, amountLamports?, address?, ... }`

User (or Chat) adds a todo and sets these. When the agent runs, it only considers todos that have `agentAction` set and executes that action, then marks the todo done.

**Pros:** Clear, no ambiguity. **Cons:** Slightly more UI (dropdown or "Add as agent task").

### Option B: Agent infers from todo text (LLM)

Todo is plain text, e.g. "Commit to finishing report by Friday" or "Save https://example.com for later". When the agent runs, we send undone todos to the LLM; it decides which ones it can do and returns actions (e.g. "I'll do todo id X: commit_solana with deadline Friday").

**Pros:** Natural language, no schema change. **Cons:** Need clear instructions so the model only "does" digital/Solana actions, not real-world tasks.

**Recommendation:** Start with **Option B** (infer from text) for the hackathon demo; optionally add **Option A** later for power users.

---

## High-level flow

1. **User** has todos in the planner (some are agent-executable, by text or by `agentAction`).
2. **User** clicks **"Run agent"** (or we run on a timer; for hackathon, button is enough).
3. **Frontend** sends to backend: `{ todos, lists, saved }` (and optionally `wallet` for Solana).
4. **Backend (Netlify function)**  
   - Calls LLM (Claude or DeepSeek) with:
     - System: "You are an agent that executes todos. You can only perform: add_saved, add_to_list, commit_on_solana (user will sign), pay_sol (user will sign), mark_todo_done. Do not claim to do real-world tasks (e.g. call someone)."
     - User message: list of undone todos (id, text, category) + current lists/saved.
   - **Claude:** Use tool use; tools are `mark_todo_done(todoId)`, `add_saved(content, type, category)`, `add_to_list(listId, text)`, `create_commitment(todoId, text, deadline)` (returns description of Solana memo tx), `prepare_pay_sol(todoId, amountLamports, toAddress)` (returns description of transfer).
   - **DeepSeek:** Ask for JSON: `{ completedTodoIds: string[], actions: [{ type, todoId?, payload }], pendingSignatures: [{ todoId, kind: 'commit'|'pay', ... }] }`.
5. **Backend** returns: `{ completedTodoIds, inAppActions, pendingSignatures }`.
   - `inAppActions`: e.g. add_saved, add_to_list (backend or frontend applies them).
   - `pendingSignatures`: Solana txs (or tx descriptions) the user must sign; each tied to a `todoId` so we can mark that todo done after sign.
6. **Frontend**  
   - Applies in-app actions (update localStorage: saved, lists; mark todos in `completedTodoIds` done).  
   - For each `pendingSignatures`, builds the real Solana tx (memo for commitment, transfer for pay), shows wallet; user signs; then mark that todo done.

Result: **agent "did" those todos** (executed the action and marked them done). Solana actions require user signature but are **triggered and prepared by the agent** — that counts as agentic + Solana.

---

## Minimal architecture

```
[Planner UI]
  - Todos (some "agent-executable" by text or agentAction)
  - Button: "Run agent"
     ↓
  POST /api/agent-run { todos, lists, saved }
     ↓
[Netlify function: agent-run]
  - LLM (Claude with tools OR DeepSeek with structured output)
  - Tools / output: mark_todo_done, add_saved, add_to_list, create_commitment, prepare_pay_sol
  - Returns: { completedTodoIds, inAppActions, pendingSignatures }
     ↓
[Planner UI]
  - Apply inAppActions (localStorage + mark done)
  - For each pendingSignature: build Solana tx → wallet.signTransaction → mark todo done
```

---

## Solana actions the agent can "do"

| Todo (example) | Agent action | Solana |
|----------------|--------------|--------|
| "Commit to finishing report by Friday" | `create_commitment` | User signs a tx with memo (commitment text + deadline) or we store hash on-chain. |
| "Send 0.01 SOL to treasury" | `prepare_pay_sol` | User signs a transfer; agent prepared it. |
| "Mint my 7-day streak badge" | `mint_achievement` | When streak is met, agent triggers mint (user signs or backend mints to user). |
| "Save https://… for later" | `add_saved` | No Solana; agent adds to Saver and marks todo done. |
| "Add 'milk' to Shopping list" | `add_to_list` | No Solana; agent adds item and marks todo done. |

Two Solana actions (commit + pay or mint) are enough for the hackathon; the rest can be in-app.

---

## Implementation outline

1. **Backend: Netlify function `agent-run`**
   - Input: `{ todos, lists, saved }` (and optionally auth so we can push updated data to Supabase).
   - If **Claude**: use Anthropic API with tools `mark_todo_done`, `add_saved`, `add_to_list`, `create_commitment`, `prepare_pay_sol`; loop until Claude stops calling tools or returns "done."
   - If **DeepSeek**: one call with prompt "For each todo you can do, output JSON: completedTodoIds, actions, pendingSignatures"; parse and return.
   - Output: `{ completedTodoIds, inAppActions: [...], pendingSignatures: [{ todoId, kind, txPayload }] }`.

2. **Frontend: "Run agent"**
   - Button in To-Do or Chat tab.
   - On click: read `getPlannerDataFromStorage()`, POST to `/.netlify/functions/agent-run`.
   - On response:  
     - For each `inAppAction`: update localStorage (saved, lists) and set `todos[i].done = true` for completed ids.  
     - For each `pendingSignature`: build Solana tx (e.g. memo, transfer), show wallet adapter, user signs; on success, mark that todo done.
   - Optionally push updated planner data to Supabase so it syncs.

3. **Solana**
   - **Commit:** Transaction with memo (e.g. "Planner commitment: <hash of text+deadline>"). Or a tiny program that stores commitment hash + deadline.
   - **Pay:** Simple SOL transfer to a given address.
   - Use `@solana/web3.js` and wallet adapter (you already have Solana auth; add adapter for signing in the app if needed).

4. **Claude vs DeepSeek**
   - **Claude:** Add `ANTHROPIC_API_KEY` to Netlify; in `agent-run` call Claude with tools; implement tool handlers that build `inAppActions` and `pendingSignatures`. More "agentic" and easier to extend.
   - **DeepSeek:** Reuse your existing key; add a dedicated system prompt and parse JSON from the reply; no new env. Faster to ship.

---

## Summary

- **"Agent does the todos"** = agent reads undone todos, executes **agent-executable** ones (in-app + Solana), marks them done. **Yes, it counts** for the hackathon.
- **Claude agents** = use Claude API with tool use for the agent; optional but strong for "agentic" and "Claude" story.
- **How:** New Netlify function `agent-run` + "Run agent" in the UI; agent returns completed todo ids + in-app actions + Solana txs to sign; frontend applies and shows wallet for Solana. Start with LLM inferring "doable" from todo text; optionally add explicit `agentAction` later.

If you tell me your choice (Claude vs DeepSeek, and "commit on Solana" vs "pay SOL" for first Solana action), I can outline the exact `agent-run` function signature, tool definitions, and the minimal frontend changes (button + handler) in your repo.
