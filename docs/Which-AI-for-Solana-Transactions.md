# Which Agent / AI to Use for Solana Transactions

## Important: the AI doesn’t “make” the transaction

Two separate parts:

1. **Decide what to do** (recipient, amount, memo, type of tx) → **AI/agent**
2. **Build and sign the Solana transaction** → **Your code** (`@solana/web3.js` + user’s wallet)

The AI never signs or sends. It only outputs a **spec** (e.g. “transfer 0.01 SOL to address X”, “memo: commitment hash”). Your app turns that spec into a real `Transaction` and the **user (or your backend)** signs it.

So: “which agent for Solana” = which AI you use to **produce that spec**.

---

## Options for the “agent” (decision layer)

| Option | Pros | Cons | Best for |
|--------|------|------|----------|
| **Claude (Anthropic)** | Strong tool use, clear “agent” story, good at structured output | New API key, cost | Hackathon narrative, “agent does todos” with tools |
| **DeepSeek** | Already in your stack (chat), cheap, good enough JSON | No native tools — you parse JSON | Fastest path, same key |
| **OpenAI (GPT-4)** | Great tool use, widely used | Another API key, cost | If you already use OpenAI |
| **Solana Agent Kit (SendAI)** | Solana-focused, plugins (tokens, NFTs, DeFi), “natural language → tx” | New dependency, different architecture | If you want a full Solana-agent framework |

**Recommendation for your Planner + hackathon:**

- **Stick with DeepSeek** for the “agent” if you want to ship fast: same Netlify function, add a dedicated “agent” prompt that returns JSON like `{ pendingSignatures: [{ kind: 'transfer', amountLamports, toAddress }, { kind: 'memo', content }] }`. Your frontend then builds the Solana tx from that.
- **Use Claude** if you want stronger tool use and a clear “Claude agent” story: define tools like `prepare_transfer(amountLamports, toAddress)` and `prepare_memo(content)`; Claude calls them; your backend returns the same `pendingSignatures`; frontend builds and signs as above.

**For actually creating/signing Solana transactions:** use **no AI**. Use:

- **Frontend:** `@solana/web3.js` + `@solana/wallet-adapter-react` (and a wallet like Phantom). You build `Transaction`, add instructions (memo, transfer), then `wallet.signTransaction(tx)`.
- **Backend (if you ever need server-signed tx):** `@solana/web3.js` + a keypair (env var). Same: build `Transaction`, sign with keypair, send.

---

## Minimal flow (any LLM)

```
User: "Send 0.01 SOL to 7xKX..." or todo "Commit to report by Friday"
        ↓
Your backend: call Claude / DeepSeek with tools or structured prompt
        ↓
Agent output: e.g. { kind: 'transfer', amountLamports: 10_000_000, toAddress: '7xKX...' }
              or   { kind: 'memo', content: 'Planner commitment: ...' }
        ↓
Your frontend: new Transaction()
  - If transfer: add SystemProgram.transfer(...)
  - If memo: add Memo program instruction
  - wallet.signTransaction(tx) → send
        ↓
Transaction is on Solana. Mark todo done.
```

The **agent** only produces `kind`, `amountLamports`, `toAddress`, `content`, etc. Your **app** does the Solana part.

---

## Summary

- **Which AI for “making” Solana transactions?**  
  Use **one** of: **Claude** (best tool use / narrative), **DeepSeek** (already there, fast), or **GPT-4**. Optionally **Solana Agent Kit** if you want a full Solana-agent stack.
- **Who actually makes the transaction?**  
  **Your code** with `@solana/web3.js` and the user’s wallet (or your keypair on the server). No AI signs or sends.

If you tell me “DeepSeek” or “Claude,” I can outline the exact agent-run response shape and the 2–3 lines of `@solana/web3.js` you need to build a memo tx and a transfer from that spec.
