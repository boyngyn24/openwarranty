# OpenWarranty

OpenWarranty is a bilingual (Vietnamese/English) personal warranty manager for electronic devices. Keep purchase details, warranty information, receipts, photos and repair history in one product record. Important lifecycle events can be anchored to **Arc Testnet** so anyone can later check whether the record fingerprint has changed.

Built with [Arc Studio](https://studio.arc.io).

The public Overview is available before sign-in. It reads registry statistics from Arc Testnet and lets visitors open and verify a shared product passport.

## Features

- Register smartphones, tablets, laptops, cameras, smartwatches, wearables, audio devices, consoles and accessories.
- Track purchase details, warranty dates, expiry status, reminders and repair history.
- Keep a lifecycle timeline. Corrections and warranty updates append a new event instead of overwriting the previous event.
- Attach document metadata and SHA-256 fingerprints. Image files are processed into local photos; the first photo is used as the product cover.
- Anchor events from an EVM wallet or a Circle-managed Google wallet, then verify the recorded fingerprints against Arc.
- Create read-only passport links and choose which fields a viewer can see. Viewers do not need a wallet.
- Use optional encrypted backups with merge or replace restore. Photos can sync as encrypted media when the backup is unlocked.
- Review warranty alerts, activity history, analytics, CSV exports and the interactive workflow/sequence/lifecycle diagrams.
- Use the optional Ask AI assistant for OpenWarranty help in Vietnamese or English. Once signed in it also analyses your own wallet on the device: statistics, spending, repairs, anchoring rate, recent activity, documents, what your wallet anchored on Arc, any device by name, side-by-side comparisons of devices, a ranking of which devices are best covered and documented, and how the wallet compares with the whole registry. Answers appear as tables.
- Read the public About, Privacy Policy and Terms of Use pages (Vietnamese and English) at `/about`, `/privacy` and `/terms`; every page footer links to them. `/.well-known/security.txt` tells researchers how to report a security problem.
- Switch between light and dark themes, search quickly with Ctrl/Cmd + K, and export local records as JSON.

**Network scope:** Arc Testnet only (Chain ID 5042002). This version does not support mainnet, ownership transfer, issuer attestations, payments, tokens or NFTs.

## How Ask AI works

Ask AI is an OpenWarranty assistant, not a general-purpose chatbot.

- **Local mode:** When no model key is configured, built-in how-to answers, documentation search and supported record queries run in the browser. Questions and record summaries are not sent to an AI provider.
- **Model mode:** When at least one provider is configured on the backend, documentation questions can be sent to the selected provider with relevant Docs passages and up to six recent chat messages for follow-up context.
- **RAG scope gate:** Before a model request, Ask AI retrieves up to three relevant passages from the bilingual OpenWarranty Docs using weighted keyword search (TF-IDF-style scoring). Questions need sufficient evidence from DApp features/workflows; generic mentions of Arc, wallets or products alone are not enough. If retrieval fails, the browser refuses the question without contacting an AI provider, and the backend independently checks question/context overlap.
- This first RAG version uses lexical retrieval rather than embeddings or a vector database. Rephrase a valid question with the exact OpenWarranty action or feature when needed. Weather, Bitcoin/token prices, political news, airdrop farming, general coding and unrelated everyday questions are outside the assistant's scope.
- **Provider selector:** Open Settings → Ask AI provider to switch between configured Groq, Gemini, OpenRouter, Cloudflare Workers AI or a custom OpenAI-compatible endpoint. The selection is saved in the current browser. The selector only lists server-configured providers; API keys never enter the browser. Configure each provider secret once, then switch in Settings without redeploying the function.
- **Record privacy:** Personal-record questions that the app can answer directly are handled locally. The optional “Include a summary of my records” checkbox is off by default. When enabled, the model receives a limited summary containing device names/categories, warranty status/end dates and event/anchor/repair counts—not serials, prices, sellers or attachment contents.
- **No wallet access:** Ask AI cannot sign transactions, access private keys or independently inspect all browser data. The app does not automatically attach wallet keys or backup passphrases. However, text you type into Ask AI is sent in model mode, so never paste secrets into the chat.

OpenWarranty does not persist Ask AI questions or answers in its backend. In model mode, the configured AI provider still processes the request under its own data policy. Do not enter seed phrases, private keys, passwords or other sensitive information.

## Data storage and privacy

- **Product records and activity:** Stored in the browser per wallet address (localStorage).
- **Photos:** Resized copies are stored in browser IndexedDB. When encrypted backup is unlocked, photos can be encrypted with the backup key and synced to the backend for restore on another device.
- **Other attachments:** The app keeps the file name, size, MIME type and SHA-256 fingerprint; original non-image files are not uploaded.
- **Encrypted backup:** The backup payload is encrypted in the browser with AES-256-GCM. The server stores the ciphertext and wallet address, not the passphrase or decryption key.
- **Short passport links:** The passport is encrypted in the browser; the server stores the ciphertext. The decryption key is in the URL fragment (#), which is not sent in HTTP requests.
- **Passport cover photos:** When enabled, a cover is encrypted with a one-off key and stored as ciphertext. The decryption key is included in the passport payload. Short links encrypt that payload before upload; the full-link fallback only compresses/encodes the payload in the URL fragment, so anyone with the full link can open it.
- **Arc registry:** Stores event fingerprints and public metadata such as opaque product/event identifiers, sequence/type, timestamp and anchoring wallet. It does not store names, serials, receipts or photo contents.

The wallet controlling an on-chain record is the record controller; that does not prove legal ownership of the physical device. Testnet data may be reset, and the contract has not had an independent third-party security audit.

## Documentation

- [In-app Docs](https://openwarranty.vercel.app/) — bilingual product and usage documentation in the Docs section.
- [docs/OpenWarranty.md](docs/OpenWarranty.md) — detailed Vietnamese product, privacy and technical guide.

## Tech stack

React 18, Vite, TypeScript, Tailwind CSS, wagmi, viem, ConnectKit (loaded only for the WalletConnect QR), Circle Wallet SDK, Solidity/Foundry, Supabase Edge Functions, Postgres and Supabase Storage.

## Development

Prerequisites: [Bun](https://bun.sh). Install [Foundry](https://book.getfoundry.sh) only if you need to build or test the Solidity contract.

~~~bash
bun install
bun run dev
~~~

Run the local API in a second terminal:

~~~bash
bun run server
~~~

The local API listens on port 3001; Vite proxies /api to it. Local data files are written under DATA_DIR (default ./data). In production, the same handler runs as the Supabase Edge Function api; set VITE_API_BASE to https://<project>.supabase.co/functions/v1/api.

Without the backend, local record management and local Ask AI remain available, but server-backed features such as Google sign-in, encrypted backup/media sync and short links require the API. Passport sharing falls back to a full link when the short-link endpoint is unavailable.

### Checks and contract scripts

~~~bash
bun run check
bun run contracts:build
bun run contracts:test
~~~

bun run check runs lint and TypeScript type-checking. To test the API integration against the deployed Supabase function:

~~~bash
API_TEST_BASE=supabase bun run scripts/test-api.ts
~~~

### Supabase deployment

Create a .env file from .env.example, fill in the required project values and server secrets, then run:

~~~bash
bun run scripts/deploy-supabase.ts all
~~~

The script applies SQL migrations, sets configured function secrets and deploys the api Edge Function. It requires SUPABASE_ACCESS_TOKEN and VITE_SUPABASE_URL. The AI route remains disabled until an AI provider key is set as a server secret.

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| VITE_REGISTRY_ADDRESS | Browser | Deployed OpenWarrantyRegistry contract address on Arc Testnet; required for anchoring and verification. |
| VITE_CIRCLE_APP_ID | Browser | Circle User-Controlled Wallets app ID for Google sign-in. |
| VITE_GOOGLE_CLIENT_ID | Browser | Google OAuth Web client ID, also configured in Circle Console. |
| VITE_WALLETCONNECT_PROJECT_ID | Browser, optional | Reown project ID for WalletConnect. Browser-injected wallets can still connect without it. |
| VITE_API_BASE | Browser, optional | Backend URL. Defaults to /api; use the Supabase Edge Function URL in production. |
| API_PROXY_TARGET | Local preview, optional | Routes the Vite /api proxy to a deployed Edge Function. |
| CIRCLE_API_KEY | Server secret | Circle API access for Google sign-in and wallet operations. Never expose it to the browser. |
| BACKUP_HMAC_SECRET | Server secret | 32-character minimum HMAC secret for backup-session tokens. |
| ALLOWED_ORIGINS | Server | Comma-separated allowed app origins (wildcards such as `https://*.example.com` work). Browsers on any other origin cannot read answers and their POST, PUT and DELETE requests are refused. Include your Vercel address and, for the Arc Studio preview, `https://*.preview.studio.arc.io`. |
| TRUST_FORWARDED_FOR | Server, optional | Set to `1` only when the backend sits behind a proxy you control that appends the client address to `x-forwarded-for`. Otherwise rate limits key on the edge-provided address. |
| AI_DEFAULT_PROVIDER | Server setting, optional | Initial provider ID: groq, gemini, openrouter, cloudflare or custom. A user choice in Settings overrides it in that browser. |
| GROQ_API_KEY / GROQ_MODEL | Server secrets, optional | Enables Groq. Default model: openai/gpt-oss-20b. |
| GEMINI_API_KEY / GEMINI_MODEL | Server secrets, optional | Enables Google Gemini through its OpenAI-compatible API. Default model: gemini-2.5-flash-lite. |
| OPENROUTER_API_KEY / OPENROUTER_MODEL | Server secrets, optional | Enables OpenRouter. Default model: openrouter/free. |
| CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_MODEL | Server secrets, optional | Enables Cloudflare Workers AI. Default model: @cf/zai-org/glm-4.7-flash. |
| AI_API_KEY / AI_BASE_URL / AI_MODEL | Server secrets, optional | Enables a custom OpenAI-compatible provider. Default endpoint is OpenAI and default model is gpt-4o-mini. |
| VITE_SUPABASE_URL | Build/deploy | Supabase project URL; also used by the deployment script to derive the project reference. |
| VITE_SUPABASE_ANON_KEY | Browser, optional | Supabase public anon key. Database and storage access is routed through the Edge Function. |
| SUPABASE_ACCESS_TOKEN | Local deploy only | Supabase Management API token used by scripts/deploy-supabase.ts. Never commit it. |
| DATA_DIR | Local server, optional | Directory for local file-backed stores. Defaults to ./data. |
| VITE_PUBLIC_APP_URL | Browser, optional | Official address of the deployed app, for example `https://openwarranty.vercel.app`. Passport share links are built from it, a copy of the app served from another address shows a warning on passport pages, and the preview shows an Open button. |
| VITE_REGISTRY_DEPLOY_TX | Browser, optional | Deployment transaction hash for reference. |

For Ask AI, add one or more provider credentials to .env as server-side values (never use a VITE_ prefix). For Supabase, run `bun run scripts/deploy-supabase.ts secrets` to set or update provider secrets; once configured, users can switch among them in Settings without deploying the function again. Free quotas and data policies vary: OpenRouter free variants have per-minute and daily limits, Cloudflare Workers AI currently includes 10,000 free Neurons per day, and Gemini free-tier requests may be used by Google to improve its products.

Get test USDC for gas from the [Circle faucet](https://faucet.circle.com).

### Security headers (Vercel)

`vercel.json` sends `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS and a `Content-Security-Policy-Report-Only` header. The policy is in report-only mode so a missing allowance cannot break sign-in. After deploying, open the app, sign in with Google and with an EVM wallet, anchor an event, and look at the browser console: if it shows no `Content-Security-Policy-Report-Only` violations, rename that header key to `Content-Security-Policy` to enforce it. Passport pages (`/p/*`, `/passport`) are marked `noindex`. Source maps are not published.

## Notes

- Product records live locally until you enable encrypted backup. Encrypted backup and photo sync are optional.
- Non-image attachment contents are not uploaded; the app stores their metadata and SHA-256 fingerprint.
- The first wallet to anchor a product controls its on-chain event sequence. This is record control, not proof of physical-device ownership.

## Agent mode (Ask AI)

When an AI provider is configured and you are signed in, the chat can switch to **Agent mode**. The model reads your records and can act through a fixed set of tools: wallet and USDC balance, statistics, devices, verify on Arc, add a device, add a repair, correct or archive, reminders, passport links, export, backup, anchor events and open pages. Anything that changes records or sends a transaction waits for your confirmation first, and anchoring still asks your wallet to approve. Records are sent to the AI provider only while Agent mode is on. Provider limits apply (a free Groq key allows about 8,000 tokens per minute, so long sessions may be rate limited).

### Model failover

The AI route tries several models in turn. If one is rate limited, unavailable or returns nothing, the next one answers, and a model that just failed is skipped for a while. Order: the provider chosen in the chat first, then every other configured provider, each with its own list of models. Groq limits are per model, so with only a Groq key the chain is `openai/gpt-oss-20b`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`. Add more free keys for deeper backup:

- `GROQ_API_KEY`, optional `GROQ_MODELS` (comma separated, tried first)
- `GEMINI_API_KEY` (Google AI Studio free tier), optional `GEMINI_MODELS`
- `OPENROUTER_API_KEY` (free models), optional `OPENROUTER_MODELS`
- `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (Workers AI free allowance), optional `CLOUDFLARE_MODELS`
- `AI_API_KEY`, `AI_BASE_URL`, optional `AI_MODELS` for any OpenAI-compatible endpoint

After changing keys run `bun run scripts/deploy-supabase.ts secrets function`. Free tiers have their own limits; check each provider.
