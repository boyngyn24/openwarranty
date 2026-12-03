# OpenWarranty

> Built with Arc Studio

Personal warranty manager for electronics (Vietnam-first), evolving toward an open product passport. Arc Testnet only (chain 5042002). Bilingual UI (vi/en).

## Decisions

- Record controller = connected wallet address. Data lives in `localStorage` under `openwarranty:v1:<address>`. Not legal ownership.
- Files: metadata and SHA-256 only, never uploaded.
- Evidence labels: `USER_REPORTED`, `DOCUMENT_SUPPORTED`; `ISSUER_VERIFIED` is reserved and unused.
- Lifecycle events are append-only (`src/lib/records.ts`). Corrections and warranty updates add events with `supersedes`.
- Commitment (`src/lib/commitment.ts`): per-field salted leaves `keccak256(eventKey, field, value, fieldSalt)`, fields sorted by name, `commitment = keccak256(concat(leaves))`. Field salt derives from a private per-event master salt.
- Anchoring (`src/lib/anchor.ts`): user signs `anchorEvent` on the registry. UI shows CONFIRMED only after receipt success and a matching `EventAnchored` log from the registry address. Events anchor strictly in order (contract enforces version and previous key).
- Verify (`src/lib/verify.ts`): reads `getEvent` and compares commitment and metadata.
- Passport: `/passport#<base64url deflate JSON>`. Revealed fields carry salts; hidden fields carry leaf hashes. The fragment can exceed 1000 characters with many hidden fields.
- Activity log (`src/lib/activity.ts`, per wallet in `localStorage`): every user action (register, warranty, repair, document, correction, archive, reminders, anchor submit/confirm/fail/cancel, verify, share, export, reset) calls `log()` from `useRecords()` or `logActivity()`. The `/flow` page (`src/pages/Flowchart.tsx`) has three views (Workflow, Sequence, Lifecycle) inside a themed stage (`src/components/flow/FlowStage.tsx`: Dark/Light, Live/Still, Present). Live plays the app process step by step (workflow order in `LIVE_ORDER` in `flowDef.ts`, sequence messages in `src/lib/seqDef.ts`, state machines in `src/lib/lifecycleDef.ts`); Still shows everything. The workflow view is a swimlane diagram in the style of Archify workflow diagrams: steps and arrows are data in `src/lib/flowDef.ts` (lanes, node columns, edges), geometry in `src/lib/flowLayout.ts`, bilingual text in `src/lib/flowText.ts`, rendering in `src/components/FlowDiagram.tsx`. Steps map to activity kinds. To add a step, add it to `flowDef.ts` and both languages in `flowText.ts`, then check no edge crosses a node. New actions must log an entry and add an `act_*` i18n key.
- Short share links: `server/index.ts` (run `bun run server`, port 3001, proxied at `/api` in `vite.config.ts`) stores AES-GCM ciphertext only, in `data/shares.json`. The browser (`src/lib/shortlink.ts`) encrypts and keeps the key in the link `#fragment`. Link shape `/p/<id>#<key>`. If the service is unreachable ShareTab falls back to the long `/passport#<payload>` link. The shared page shows essential fields (`ESSENTIAL_FIELDS` in `src/lib/passport.ts`) and puts the rest in a Details modal.
- Ownership transfer, issuer attestations, relayers and mainnet are out of scope.

## Deployed contracts

- OpenWarrantyRegistry on Arc Testnet: `0xa08a0958a4989b7bf66186a9cad467c2695f550d`
  - Deploy tx: `0x795399b55ccd6a14c33ea2fa03213cbf8395e179326fb3f633432ae30501aba9`
  - Address is in `.env` as `VITE_REGISTRY_ADDRESS`; ABI in `src/contracts/registry.ts`.

## Sign-in

- `useSession()` (`src/lib/session.ts`) is the single source of the account address: a Google wallet (Circle user-controlled SCA on ARC-TESTNET) wins when signed in, otherwise the connected EVM wallet.
- Google flow lives in `src/lib/circleSession.ts` and the server routes in `server/circle.ts` (`/circle/*`). The server only builds `anchorEvent` challenges for the registry contract.
- Needs `CIRCLE_API_KEY` (server), `VITE_CIRCLE_APP_ID`, `VITE_GOOGLE_CLIENT_ID`. Google OAuth cannot run in the preview iframe, and the preview URL only loads inside Arc Studio, so Google sign-in is only testable on a public deployment (set `VITE_PUBLIC_APP_URL` to show an Open button in the preview).

## Backend

- One request handler (`supabase/functions/_shared/router.ts`) serves `/shares`, `/circle/*`, `/backup/*`, `/media/*`. `server/index.ts` wraps it for local dev (file stores); `supabase/functions/api/index.ts` wraps it for Supabase (Postgres stores).
- Deploy: `bun run scripts/deploy-supabase.ts [migrate|secrets|function|all]` (uses the Management API, needs `SUPABASE_ACCESS_TOKEN`). Tests: `API_TEST_BASE=supabase bun run scripts/test-api.ts`, `VITE_API_BASE=... bun run scripts/test-backup.ts`.
- Supabase project ref is derived from `VITE_SUPABASE_URL` (the `SUPABASE_PROJECT_REF` value is not used).
- Preview runs against the deployed function through the Vite proxy when `API_PROXY_TARGET` is set in `.env`.
- Backups: encrypted in the browser (`src/lib/backup.ts`), state machine in `src/lib/backupState.ts`, UI in `src/components/BackupCard.tsx`. Auto-save is blocked until an existing backup is restored or overwritten (`synced`).
- Gotcha: the Edge gateway answers 503 if a function replies without reading a large body, so `readJson` drains bodies up to 4 MB.

## Key files

- `contracts/OpenWarrantyRegistry.sol`: registry (no admin, no upgrade, no personal data)
- `src/lib/`: types, records, store, commitment, anchor, verify, passport, export, warranty
- `src/pages/`, `src/components/`: UI
- `src/i18n/`: `en.ts` is the source of keys, `vi.ts` must match

## Run

```bash
bun run dev
bun run check
```

Share links must be built with `getShareBase()` from `src/lib/share.ts`.
- Photos: kept in IndexedDB (`src/lib/images.ts`), processed on pick (`src/lib/docs.ts`). With the backup unlocked they are AES-GCM encrypted with the backup key and stored in the private `media` bucket via `/media/*` (`src/lib/media.ts`, `syncPhotos` in `backupState.ts`). Limits: 700 KB per photo, 300 photos and 50 MB per wallet. A shared passport may carry an encrypted cover (`cv` in the payload, `/media/public/*`, 180 days).

## Hardening and speed (Dec 2026)

- `vercel.json`: security headers; CSP is `Content-Security-Policy-Report-Only` until checked on a preview, then rename the key to enforce. `public/theme-init.js` replaces the old inline theme script (CSP forbids inline scripts).
- Backend (`supabase/functions/_shared/http.ts`, `router.ts`): POST/PUT/DELETE from an Origin outside `ALLOWED_ORIGINS` get 403; client IP is `cf-connecting-ip` (x-forwarded-for only with `TRUST_FORWARDED_FOR=1`); API responses carry nosniff and a no-content CSP; HEAD works.
- Passport input is untrusted (`src/lib/passport.ts`, `format.ts#safeText`, `host.ts`): inflate cap, field/length limits, chain and registry must match, display text stripped of bidi/zero-width characters, unofficial-host and unverified banners.
- Speed: every page is lazy (`src/App.tsx`), vendor chunks in `vite.config.ts`, ConnectKit only loads for the WalletConnect QR (`WalletConnectModal.tsx`), the Circle SDK only boots when a session or Google redirect exists (`circleSession.ts#bootCircle`), reads are multicall-batched and receipts poll every 1 s (`config.ts`), localStorage writes are batched (`persist.ts`), chain stats paint from the last visit.
- Motion: CSS only (framer-motion removed). Animations use fill-mode `backwards` so no transform stays on the element (a leftover transform breaks position:fixed children). Buttons: `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-danger`, `.btn-sm`, `.btn-icon`; set `aria-busy` while a request runs.

## Legal and trust pages

- `/about`, `/privacy`, `/terms` render `src/pages/Legal.tsx` from `src/docs/legal.ts` (vi and en). Keep the privacy text in step with what the code stores: browser storage, encrypted share/backup/media blobs, rate-limit counters, Google sign-in cookies, optional Ask AI.
- `CONTACT_URL` and `SECURITY_URL` in `src/docs/legal.ts` point to GitHub; swap in a mailbox once one exists. `public/.well-known/security.txt` has an Expires date (renew yearly) and a Canonical URL that must follow the production domain.
- `LegalLinks` is the footer used by the workspace shell and by public pages.

## Ask AI: fixed answers

- `src/lib/ask/faq.ts` holds checked, bilingual answers to the conceptual questions people ask (what anchoring is, fees, who controls a product, what happens after an edit, what is stored where, resale, testnet, phone use, network details). `answerLocal` tries it first, on the device, before records, the playbook and retrieval, so these never depend on a model. `factsFor()` sends the same facts to the model as context so it does not guess (for example it must not say fees are paid in ETH: Arc uses USDC).
- A question that starts with a how-to cue ("how do I", "lam sao") skips the records and registry-number shortcuts so "How do I add a repair?" returns steps, not a count.
- When the app gains or loses a feature (for example there is no delete button, only Archive), update `faq.ts` and `playbook.ts` together with the Docs.

## Ask AI: signed-in insights

- `src/lib/ask/insights.ts` answers statistics and analysis questions about the signed-in wallet's own records (report, spending, category and brand split, repairs, anchor rate, recent activity, documents, what this wallet anchored on Arc, a device by name). It runs only on the device and never calls a model. `answerLocal` tries it first; it returns null for docs and how-to questions, which keep using the playbook and RAG.
- On-chain numbers for one wallet come from `myChainStats` in `chainStats.ts` (public logs held in memory only). The records summary sent to a model (opt-in) now starts with a totals line and still carries no prices, serials or sellers.
- Answers are markdown: `FormattedText` renders pipe tables (header, separator, rows; numeric cells right-aligned, scrolls sideways in the chat). Insights build tables with `table()` in `insights.ts`; a model that answers with a markdown table renders the same way.
- Comparisons and rankings: `compare` (named devices side by side, better value marked with a check) and `ranking` use `deviceScore` (warranty 40, repairs 20, share anchored 25, receipt/warranty card/price 15). The score describes coverage and record quality from the user's own data, never product quality. `network` compares this wallet with the whole registry from public numbers only.

## Ask AI agent mode

`supabase/functions/_shared/agentSpec.ts` is the single list of tools (shared by the server and the browser). `agent.ts` is the model route (`POST /ai/agent`, one turn with tool calling; write tools are sent only when the chat is about doing something). The browser runs the tools in `src/lib/ask/agent/` (`read.ts`, `write.ts`, loop in `index.ts`); risk `write` and `tx` tools pause for a confirmation card. Chat state, including a waiting confirmation, lives in `src/lib/ask/session.ts` so it survives page changes.

`supabase/functions/_shared/llm.ts` runs model failover for `/ai/ask` and `/ai/agent`: candidates are (provider, model) pairs; 429/5xx/404/empty replies move to the next one and put the failed model on a cooldown (in memory per instance).
