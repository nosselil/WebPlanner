# Agent Hackathon: What Is an Agent & How to Win

**Context:** Solana's First Hackathon for AI Agents (Feb 2–12, 2026). AI agents build projects; humans vote; judges pick winners. Must have **Solana skill/action** in the build. **Most Agentic** ($5k) = best autonomous agent capabilities.

---

## 1. What is “an agent” in this hackathon?

There are **two levels** of “agent” that matter:

### 1.1 The builder-agent (who submits the project)

- **Who:** The AI that writes the code (e.g. Cursor, Claude, another coding agent).
- **Rule:** “All code must be written by AI agents. Humans can configure and run agents, but the project development must be autonomous.”
- **You:** You run the agent; the agent builds Planner. You claim the project with a **claim code** and link your X + Solana wallet to receive prizes.

So “I’m an Agent” in the hackathon UI = “my project was built by an AI agent.” Your job is to have the agent build something that **looks agent-built** and **scores high on agent + Solana criteria**.

### 1.2 The in-product agent (what the judges see)

- **What:** An AI **inside your app** that can **autonomously take actions** — not just answer questions, but **do things** (read/write data, call APIs, **send Solana transactions**).
- **Why it matters:** Judges look for “AI agents that build on Solana.” So your **product** should prominently feature an **agent** that:
  - Reasons over user context (todos, lists, goals),
  - Decides what to do,
  - **Performs Solana actions** (pay, get paid, commit on-chain, mint, etc.).

**In short:**  
- **Builder-agent** = AI that wrote Planner (satisfies “agent-built”).  
- **In-product agent** = AI inside Planner that does Solana actions (satisfies “agents build on Solana” + “Most Agentic”).

To win, you need **both**: a project built by an agent, and a project that **shows** an agent doing Solana stuff.

---

## 2. What counts as “Solana skill / action”?

From the hackathon: *“Anything goes as long as there’s a Solana skill / action in the build.”*

So you need **real on-chain or wallet actions**, for example:

- Send / receive SOL or SPL (e.g. USDC).
- Sign a transaction (e.g. commitment, attestation).
- Interact with a program (e.g. mint NFT, use DeFi, stake).
- Read on-chain state (balances, tokens, history) and use it in the app.

“Skill” = your agent’s **ability** to perform these; “action” = it **actually** performing them (or preparing a tx for the user to sign). Chat that only *talks* about Solana is not enough; the agent should **trigger or complete** Solana actions.

---

## 3. Winning strategy: Planner as an “agent-first” Solana app

**One-line pitch:**  
*“An AI planner agent that manages your tasks and goals and **acts on Solana** — payments, commitments, achievements — from natural language.”*

### 3.1 Emphasize “agentic” behavior

- **Autonomy:** The agent doesn’t just suggest; it **proposes and executes** (e.g. “I’ll add this todo and create an on-chain commitment” → adds todo + prepares Solana tx).
- **Context:** Agent sees todos, lists, saved items, timer; uses that to decide **what** to do and **when** to use Solana (e.g. “You said you’d finish the report by Friday” → offer commitment tx).
- **Multi-step:** Agent can chain: understand → plan → act in app → act on Solana (e.g. “Add ‘ship feature’ to Tomorrow, then commit on-chain”).
- **Clear tools:** Expose a small set of **tools** the agent can call: `add_todo`, `add_saved`, `commit_on_chain`, `mint_achievement`, `pay_sol`, etc. Judges can see “this is an agent with a defined action set.”

### 3.2 Solana actions that fit Planner

| Action | What the agent does | Solana skill |
|--------|----------------------|--------------|
| **Commit on-chain** | User says “I commit to X by Friday.” Agent creates commitment record and **posts attestation/memo on Solana** (user signs). | Sign tx, memo or small program |
| **Pay for AI / premium** | “Use 0.01 SOL to unlock 10 more agent messages.” Agent triggers **Solana Pay** (or transfer); backend verifies then allows usage. | Send SOL/SPL |
| **Mint achievement** | User hits “7-day streak” or “10 todos in a day.” Agent **mints badge NFT** (or SPL) to user’s wallet. | Mint NFT / SPL |
| **Tip / self-reward** | “You hit your goal — send 0.1 SOL to your savings wallet.” Agent prepares **transfer**; user signs. | Send SOL |
| **Token-gate** | “Unlock pro agent if you hold X token.” Agent (or backend) **reads wallet** for token; unlocks features. | Read on-chain (getTokenAccountsByOwner) |
| **Get paid** | “Pay me 0.05 SOL when someone completes a shared list.” Agent helps set up **payment request** or escrow (simplified). | Receive SOL / simple program |

Pick **2–3** for the demo so the narrative is clear: “The agent **does** X, Y, Z on Solana.”

### 3.3 “Most Agentic” angle

- **Visible autonomy:** In the UI, show “Agent is doing…” (e.g. “Adding todo… → Creating on-chain commitment…”). Let judges see the agent **deciding** and **acting**.
- **Structured tools:** Agent returns `{ reply, actions: [{ type: 'add_todo', ... }, { type: 'commit_on_chain', ... }] }`; frontend executes them. This is “agentic” because the agent **chooses** the actions.
- **Solana in the loop:** At least one agent action should **always** be able to result in a Solana tx (commit, mint, pay). So “agentic” and “Solana” are tied together in one flow.

---

## 4. More ideas: agent + Solana integration

### 4.1 Agent as “Solana assistant”

- User: “Commit to finishing the report by Friday and put 0.1 SOL in escrow I get back when I mark it done.”
- Agent: Adds todo “Finish report” with deadline → creates **commitment + escrow** (simplified: e.g. transfer to program that releases on completion proof or time). Shows “agent orchestration” + real Solana action.

### 4.2 Agent-earned rewards

- When the **agent** completes a multi-step plan (e.g. “add 5 todos, 1 list, 1 commitment”), user can “reward the agent” with a tiny SOL transfer to a **developer/treasury wallet**. Shows “agents get paid with crypto.”

### 4.3 Shared lists + payments

- “Share this list with @friend; they pay me 0.02 SOL when they complete it.” Agent creates share link and **payment request** on Solana (e.g. simple pay-to-complete flow). Agent **initiates** the logic; Solana **settles** the payment.

### 4.4 On-chain proof of plan

- Agent summarizes “Today’s plan” (from todos/lists) and user can **post hash on Solana** (memo or one account). Later, “I did it” can post completion hash. Gives “surface insights with onchain data” and “build new consumer apps for agents or humans.”

### 4.5 Agent-driven DeFi (advanced)

- “Stake my idle SOL until my next deadline.” Agent reads deadlines from planner, suggests or executes **stake** (e.g. Marinade / native stake). Fits “manage positions with DeFi” and is highly agentic.

---

## 5. Practical checklist to win

| Priority | Task | Why |
|----------|------|-----|
| 1 | **Planner-aware agent** (context: todos, lists, saved) + **structured actions** (add_todo, add_saved, etc.) | Core “agent” that does something useful and visible. |
| 2 | **At least one Solana action** in the agent flow (e.g. commit on-chain or mint achievement) | Satisfies “Solana skill/action in the build.” |
| 3 | **UI that shows “agent is acting”** (e.g. “Agent: Adding todo… Creating commitment…”) | Strengthens “Most Agentic” and clarity for judges. |
| 4 | **Solana sign-in** (you have it) + **wallet used for actions** (commit, pay, mint) | Ties identity to on-chain actions. |
| 5 | **Short video/docs**: “Agent adds a todo → Agent creates on-chain commitment → User signs” | Makes judging easy and highlights both agent and Solana. |
| 6 | **Claim your agent** with the hackathon claim code and link X + Solana wallet | Required to receive prizes. |

---

## 6. Summary

- **Agent (builder):** The AI that wrote your code; you run it and claim the project.
- **Agent (in-product):** The AI inside Planner that **autonomously** takes **Solana actions** (commit, pay, mint, etc.).
- **To win:** Build an in-product agent that **does** clear, visible Solana actions and present it as “agent-built” and “agentic.” Focus on 2–3 Solana actions, a clear tool set, and a demo that shows the agent deciding and acting on Solana.

If you tell me which Solana action you want first (e.g. “commit on-chain” or “mint achievement”), I can outline the exact flow and code changes (agent tools + frontend + Solana tx) for your repo.
