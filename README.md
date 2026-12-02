# OpenWarranty

A personal warranty manager for electronics. Keep purchase details, receipts, warranty dates, repairs and a lifecycle timeline for each device, then anchor a fingerprint of important events on Arc Testnet so anyone can check a record was not altered afterwards. Interface in Vietnamese and English.

Built with [Arc Studio](https://studio.arc.io)


The Overview is public: before signing in it shows live numbers read from the registry on Arc Testnet (events anchored, products, wallets, anchors per day, recent anchors) and lets anyone check a passport link.

## Features

- Register smartphones, tablets, laptops, cameras, smartwatches, wearables, audio devices, consoles and accessories
- Purchase details, receipt files, warranty dates and expiry status
- Real photos of each device (first photo is the cover) and of receipts. They stay on the device, and sync encrypted to the server when the backup is unlocked
- Optional cover photo on a shared passport
- Reminders and a warranty alerts view
- Analysis page: record journey funnel, records per device by cohort, activity retention heatmap and CSV export
- Dark and light themes, quick search (Ctrl or Cmd + K), and smooth page, chart and button motion that respects reduced-motion settings
- Repair history and a lifecycle timeline where edits add new events instead of overwriting old ones
- Evidence labels: user reported, document supported (issuer verified is reserved for later)
- Anchor events on Arc Testnet from your own wallet and verify them against the chain
- Short, read-only passport links that reveal only the fields you choose. Viewers see the key fields and open a Details window for the rest
- A workspace with a sidebar: overview, products, warranty calendar, repair history, shared passports, Arc verification
- Optional encrypted backup of your records (passphrase you choose, stored encrypted per wallet), with merge or replace restore
- Two ways to sign in: Google (Circle creates a wallet for you, network fees sponsored, approve with a PIN) or any EVM wallet
- A Docs tab explaining the app, its security model and how to use it
- A Flowchart tab with three diagram views (workflow, sequence, lifecycle), dark and light themes, a Live mode that plays the app process step by step with a 0 to 100% progress bar, a detail panel for each step, zoom, and a presentation view, and an activity timeline of everything you do (also shown per product)
- JSON data export and a reset for demo data

Arc Testnet only. No mainnet configuration, no ownership transfer in this version.

## Documentation

See [docs/OpenWarranty.md](docs/OpenWarranty.md) for what the app is, how it works, how it protects your data and how to use it (Vietnamese).

## Tech stack

React, Vite, TypeScript, Tailwind CSS, wagmi, viem, ConnectKit, Solidity (Foundry).

## Development

Prerequisites: [Bun](https://bun.sh), and [Foundry](https://book.getfoundry.sh) if you want to build the contract.

```bash
bun install
bun run dev
```

The backend (short share links, Google sign-in, encrypted backups) is one handler in `supabase/functions/_shared`. Locally run `bun run server` next to `bun run dev`; Vite proxies `/api` to it. In production it runs as the Supabase Edge Function `api`: set `VITE_API_BASE` to `https://<project>.supabase.co/functions/v1/api`. Without a backend the app falls back to long full share links.

Deploy the backend with `bun run scripts/deploy-supabase.ts all` (migrations, secrets, function) and check it with `API_TEST_BASE=supabase bun run scripts/test-api.ts`.

Other scripts: `bun run check` (lint and typecheck), `bun run contracts:build`, `bun run contracts:test`.

### Environment variables

| Name | Purpose |
| --- | --- |
| `VITE_REGISTRY_ADDRESS` | Address of the deployed `OpenWarrantyRegistry` contract on Arc Testnet. Required for anchoring and verification. |
| `CIRCLE_API_KEY` | Circle API key, server only. Needed for Google sign-in (the link service also hosts the `/circle/*` routes). Never commit it. |
| `VITE_CIRCLE_APP_ID` | App ID from Circle Console, Wallets, User Controlled, Configurator. Needed for Google sign-in. |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Web client ID, also entered in the Circle Console Social Logins settings. Needed for Google sign-in. |
| `VITE_WALLETCONNECT_PROJECT_ID` | Optional. Free project id from cloud.reown.com. Adds WalletConnect (mobile and hardware wallets by QR code). Without it, browser wallets and Coinbase Wallet still connect. |
| `GROQ_API_KEY` | Optional, server secret. Turns on the model behind Ask AI using Groq (default model `openai/gpt-oss-20b`, change with `GROQ_MODEL`). |
| `AI_API_KEY` | Optional, server secret. Same, for any other OpenAI-compatible endpoint. Without it, Ask AI answers from the docs and the user's records on the device. Also `AI_BASE_URL` and `AI_MODEL`. |
| `VITE_API_BASE` | Optional. Backend base URL. Defaults to `/api` (the Vite proxy). In production use the Supabase Edge Function URL. |
| `API_PROXY_TARGET` | Optional, local preview only. Send `/api` to the deployed Edge Function instead of the local server. |
| `BACKUP_HMAC_SECRET` | Server secret (32+ characters) that signs backup sessions. Set as a Supabase function secret. |
| `ALLOWED_ORIGINS` | Server setting: comma-separated app origins allowed to call the backend (wildcards such as `https://*.example.com` work). |
| `SUPABASE_ACCESS_TOKEN` | Local only. Used by `scripts/deploy-supabase.ts` to run migrations and deploy. Never commit it. |
| `VITE_SUPABASE_URL` | Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | Supabase public (anon) key. The database is closed to it. |
| `DATA_DIR` | Optional. Where the local server keeps its files. Defaults to `./data`. |
| `VITE_REGISTRY_DEPLOY_TX` | Optional. Deployment transaction hash, for reference. |

Get test USDC for gas from the [Circle faucet](https://faucet.circle.com).

## Notes

- Records are stored in the browser, per wallet address. Files are never uploaded: only the name, size and a SHA-256 fingerprint are kept.
- The wallet that manages a record is not proof of legal ownership of the physical device.
