# AI Agents & Solana Integration Ideas for Planner

Quick recap of your stack: **React + Vite**, **Supabase** (auth with email + Ethereum/Solana Web3, `planner_data` sync, section allowlist), **Netlify** (DeepSeek chat serverless function). Data lives in localStorage and syncs per user: todos, lists, saved items, timer rests, chat messages.

Below are concrete ideas for **AI agents** and **Solana** that build on what you already have.

---

## 1. AI agents

### 1.1 Planner-aware chat (context + tools)

**Current:** Chat talks to DeepSeek with only the conversation history; it doesn’t see or change planner data.

**Idea:** Make the AI “planner-aware” by:

- **Context:** When the user is signed in, send a read-only snapshot to your chat API (e.g. from `getPlannerDataFromStorage()` or from Supabase): todos (with done/undone), list names + top items, saved categories, last timer state. Keep it small (e.g. last 20 todos, 5 lists, summary of saved).
- **System prompt:** Tell the model it’s a “planner assistant”: it can answer “what’s on my plate?”, “what did I save for later?”, “suggest a next task,” “when did I last take a break?”
- **Tools / structured actions:** Add a second step where the model can return **actions** the frontend (or a Netlify function) applies:
  - `add_todo({ text, category, link? })`
  - `complete_todo(id)` / `undo_todo(id)`
  - `add_list_item(listId, text)` or `create_list(name, items[])`
  - `add_saved({ type, content, category? })`
  - `start_timer(durationMinutes?)`

Flow: user message → backend calls DeepSeek with context + tool definitions → model returns reply + optional list of actions → frontend (or server) applies actions to localStorage/Supabase and syncs.

This turns Chat into a **planner agent** that can both answer and act.

### 1.2 Quick actions and “add to planner” from anywhere

- **Shortcuts:** Buttons or phrases in Chat: “Add to Tomorrow: call dentist” → parse (or one more small LLM call) → `add_todo({ text: "call dentist", category: "Tomorrow" })`.
- **Saver from chat:** “Save this link for later: https://…” → `add_saved({ type: 'link', content: url, category: 'forlater' })`.
- **List from chat:** “Create a packing list with: passport, charger, meds” → `create_list("Packing", ["passport", "charger", "meds"])`.

Same backend: either strict parsing or a small “intent + slots” model that outputs structured JSON; frontend runs the same `add_todo` / `add_saved` / list helpers you already have.

### 1.3 Proactive / scheduled agent (optional, later)

- **Daily digest:** A cron (e.g. Netlify scheduled function or Supabase cron) that, for users who opted in, reads their planner_data, asks the model for a “today’s focus” or “3 priorities,” and sends an email (Resend, etc.) or stores a “digest” in Supabase for the app to show.
- **Gentle nudge:** “You have 3 overdue todos” or “You haven’t taken a break in 2 hours” — either in-app banner or same digest channel.

This stays optional and doesn’t change the core UX.

### 1.4 Implementation order

1. **Context only:** Add a Netlify (or Supabase Edge) function that accepts `messages` + `plannerContext` (todos, lists, saved summary); send plannerContext in the system prompt. No tools yet.
2. **Structured actions:** Define a small JSON schema for actions; in the same function, ask the model to respond with `{ reply, actions?: [...] }`; frontend calls an “apply actions” API or applies actions client-side from the response.
3. **Tool use:** If you prefer, switch to a model that supports tool/function calling and map tools to `add_todo`, `add_saved`, etc., and keep the same application logic.

---

## 2. Solana

You already use **Solana for auth** (`signInWithWeb3('solana')`). Below are ways to go beyond “sign in with wallet.”

### 2.1 Pay-per-use AI (micro-payments)

- **Problem:** API costs for DeepSeek (or any model) can grow with usage.
- **Idea:** Optional “premium” or “paid” chat: user pays a small amount in **SOL or USDC** per request (e.g. 0.001 SOL or $0.01) before the request is sent.
- **Flow:** Frontend requests a “payment intent” from your backend (amount, memo); user signs a Solana transaction (or uses Solana Pay); backend verifies the payment on-chain, then runs the chat function and returns the reply.
- **Libraries:** `@solana/web3.js`, wallet adapter (e.g. `@solana/wallet-adapter-react`) for the frontend; backend verifies signature and checks the chain.

Useful if you want to offer a higher tier or cap free usage without subscriptions.

### 2.2 Achievements / proof-of-planning (NFTs or SPL)

- **Idea:** When a user hits a milestone (e.g. “7-day streak,” “10 todos done in a day,” “first list completed”), offer to mint a **non-transferable badge** (NFT or SPL token) on Solana.
- **Why Solana:** Cheap tx, good for “proof of X” and composability (wallets show it, other apps could recognize “Planner power user”).
- **Implementation:** Use Metaplex (NFT) or a simple SPL token; mint from a backend that checks Supabase/planner_data for the milestone, then asks the user to sign (or you pay gas and mint to their wallet). Store `mint_address` in Supabase per user so you don’t double-mint.

Increases engagement and gives a clear “Solana + Planner” story.

### 2.3 On-chain commitments / attestations

- **Idea:** User says “I commit to finishing the report by Friday.” You store that commitment in the app and optionally **attest on Solana** (e.g. memo in a tx, or a tiny program that stores commitment hash + deadline).
- **Flow:** User writes commitment + deadline; frontend (or backend) creates a short message hash; user signs a Solana tx that includes this hash (e.g. memo); your backend or indexer stores `user_id, commitment_text, deadline, signature`. No need for a custom program at first — memo or a single “commitment” account is enough.
- **UX:** “Your commitment is on-chain” badge; later, “Completed on time” could be another on-chain record.

Differentiates Planner as “commitments you can prove.”

### 2.4 Token-gated features

- **Idea:** Hold a certain SPL token or NFT (e.g. “Planner Pro”) to unlock:
  - More AI messages per day,
  - Planner-aware agent (context + tools),
  - Or “pro” sections you already gate with `section_allowlist`.

- **Flow:** After Solana sign-in, backend (or Edge function) checks the user’s wallet for the token (e.g. `getTokenAccountsByOwner`); if balance > 0, set a claim or flag in Supabase or return a JWT that your app and Netlify functions respect.

Fits your existing allowlist model: “allowed” can be “has token” instead of (or in addition to) manual allowlist.

### 2.5 Tipping / self-rewards

- **Idea:** “You hit your weekly goal — send 0.1 SOL to your savings wallet” or “Tip the Planner project: 0.01 SOL.” Simple SOL transfer from the connected wallet; you can use Solana Pay links or a small in-app flow with the wallet adapter.

Lightweight way to add Solana without changing core logic.

---

## 3. Combining AI agents + Solana

- **Premium agent behind paywall:** Free users get N messages per day; extra messages or “planner-aware + tools” require a small SOL/USDC payment (2.1) or holding a token (2.4).
- **Proof of use:** After the agent adds a todo or list, user can optionally “commit on-chain” (2.3) or mint a badge when they complete those items (2.2).
- **Unified identity:** Same Solana wallet signs in (already), pays for AI, and receives achievement NFTs — one account across auth, payments, and rewards.

---

## 4. Suggested next steps

| Priority | What | Why |
|----------|------|-----|
| 1 | Planner context in chat (read-only) | Low effort, big upgrade: agent can answer “what’s on my plate?” |
| 2 | Structured actions (add_todo, add_saved, etc.) | Makes the agent actionable without changing your DB model |
| 3 | Solana wallet adapter in the app | You already use Solana for auth; adapter gives you “connect wallet” for payments / minting |
| 4 | Pay-per-use or token-gate for AI | Monetization or usage control using Solana |
| 5 | On-chain commitments or achievements | Strong differentiator and engagement |

If you tell me which of these you want to implement first (e.g. “planner context + add_todo” or “Solana Pay for chat”), I can outline concrete API shapes, env vars, and code changes in your repo (e.g. `netlify/functions/chat.js`, `Chat.tsx`, `supabase.ts`).
