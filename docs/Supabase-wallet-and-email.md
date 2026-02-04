# Supabase: Wallet sign-in (Solana / Ethereum)

## Enable Web3 in Supabase

- **Dashboard:** Authentication → Providers → enable **Web3** (Solana + Ethereum).
- **CLI (optional):** In `supabase/config.toml`:
  ```toml
  [auth.web3.solana]
  enabled = true
  [auth.web3.ethereum]
  enabled = true
  ```
Without this, wallet sign-in returns 422 (“Web3 provider is disabled”).

## Wallet address is the identity

- **No email required.** Wallet users are identified by their wallet address. In the app they see “Signed in as Wallet: 7xKXtg…Q8f3n” (or similar). That is their title on the platform.
- In **Supabase → Authentication → Users**, wallet-only users appear with an empty email. We persist the wallet to **user metadata** (`wallet_address` and `address`) via `updateUser` on sign-in and when we have it from localStorage, so it is saved server-side. In the dashboard, open a user → **User metadata** (raw_user_meta_data) to see `wallet_address` / `address`. We also keep a localStorage copy so the app can show “Signed in as Wallet: 7xKXtg…” after reload.

## Data saved by user id (with or without email)

- Lists and all app data are saved to `planner_data` by **user id** (`auth.uid()`), not by email.
- Wallet users’ data is saved the same way as email users. Nothing depends on adding or syncing an email. Data is saved whether or not the user has an email on their account.

## Data saving for Web3 users

- Wallet sign-in creates a user in **Authentication → Users** (same as email sign-in).
- After connecting with Solana/Ethereum we **push once immediately** so current data is saved.
- If data doesn’t save: check the gear popup for a sync error. Ensure **Redirect URLs** in Supabase include your app URL (e.g. `https://yoursite.netlify.app`).
