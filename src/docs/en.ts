import type { DocSection } from './types'

export const docsEn: DocSection[] = [
  {
    id: 'what',
    title: 'What is OpenWarranty',
    blocks: [
      {
        type: 'p',
        text: 'OpenWarranty is a personal warranty manager for electronics. Each device has a record with purchase details, receipts, warranty dates, repair history and a lifecycle timeline.',
      },
      {
        type: 'p',
        text: 'Unlike a spreadsheet or a notes app, important events can be anchored on the Arc Testnet blockchain as a "fingerprint". Anyone can later check whether a record was changed after anchoring, without trusting the person who hands it over.',
      },
      { type: 'h3', text: 'Who it is for' },
      {
        type: 'ul',
        items: [
          'People who want receipts, warranty deadlines and repairs in one place.',
          'Second-hand sellers who want to share a device history when listing it.',
          'Second-hand buyers who want to inspect the history that is available.',
        ],
      },
      { type: 'h3', text: 'Not in this version' },
      {
        type: 'p',
        text: 'Ownership transfer between accounts, manufacturer or retailer integrations, repair-shop accounts, warranty claim automation, payments, tokens, NFTs and native mobile apps.',
      },
    ],
  },
  {
    id: 'how',
    title: 'How it works',
    blocks: [
      {
        type: 'table',
        head: ['Part', 'Role'],
        rows: [
          ['Your browser', 'Stores all records, computes fingerprints, shows the interface'],
          ['EVM wallet (for example MetaMask)', 'Is the account that manages records and signs anchor transactions'],
          ['Google wallet (managed by Circle)', 'A wallet created from your Google account; it is also the account that manages records. You approve each anchoring with a PIN and need no USDC because network fees are sponsored'],
          ['OpenWarrantyRegistry contract', 'Records event fingerprints on Arc Testnet'],
          ['Arc Testnet', 'The blockchain network. Gas is paid in test USDC'],
        ],
      },
      { type: 'p', text: 'The backend does not store your records in readable form. When the related features are enabled, it stores only encrypted payloads: short-link passports, optional record backups and synced photos. Decryption keys are not sent to the server.' },
      { type: 'h3', text: 'Life of a record' },
      {
        type: 'ol',
        items: [
          'Local record: every action (register, purchase, warranty, repair, document, correction, archive) creates a lifecycle event in your browser, first marked "Not anchored".',
          'Fingerprint: each field is mixed with its own random value (a "salt") and hashed into one fingerprint for the event.',
          'Anchor on Arc: you press "Anchor on Arc" and sign the transaction in your wallet. Only the fingerprint and a few opaque identifiers go to the contract.',
          'Confirmation: the app waits for the transaction, reads the contract log and checks it is this exact event before showing "Confirmed on Arc". There is no fake progress.',
          'Verification: the app recomputes the fingerprint from the record and compares it with the value on Arc. The result is Match, Mismatch or Not anchored.',
          'Sharing: you create a read-only passport link and choose which fields viewers can see. The recipient checks it against Arc with no wallet.',
        ],
      },
      { type: 'h3', text: 'Append-only' },
      {
        type: 'p',
        text: 'Events are never edited. When you update a warranty or correct a detail, the app creates a new event that points to the earlier one. The contract also enforces order: event 2 can only be anchored after event 1, forming a chain that cannot be skipped or inserted into.',
      },
      { type: 'h3', text: 'Evidence labels' },
      {
        type: 'table',
        head: ['Label', 'Meaning'],
        rows: [
          ['User reported', 'Entered by you, no document attached'],
          ['Document supported', 'You attached a document. The app has not authenticated the file or its issuer'],
          ['Issuer verified', 'Reserved for a future phase, not used yet'],
        ],
      },
      {
        type: 'note',
        text: '"Confirmed on Arc" means the fingerprint was written to the blockchain exactly as you sent it. It does not mean the information in the record is true. Anchoring only proves the record has not changed since it was anchored.',
      },
    ],
  },
  {
    id: 'security',
    title: 'Security and privacy',
    blocks: [
      { type: 'h3', text: 'Where data lives' },
      {
        type: 'table',
        head: ['Data', 'Stored in', 'On the blockchain'],
        rows: [
          ['Name, brand, model, price, seller, notes', 'Your browser', 'No'],
          ['Receipt and warranty card files', 'Only name, size and SHA-256 are kept. The file is never uploaded', 'No'],
          ['Device and receipt photos', 'Kept on this device (IndexedDB). When you unlock the backup, photos are encrypted with your backup passphrase and stored on the server so another device can restore them. The server cannot view them. A photo goes into a passport only if you turn on Include cover photo', 'No'],
          ['Private salts', 'Your browser', 'No'],
          ['Short-link passport ciphertext', 'The server (Supabase), encrypted, without the key', 'No'],
          ['Records backup (optional)', 'The server (Supabase), encrypted with your passphrase, next to your wallet address', 'No'],
          ['Event fingerprints', 'Your browser and Arc', 'Yes'],
          ['Product key, event key, sequence number, event type', 'Your browser and Arc', 'Yes'],
          ['Anchoring wallet address and time', 'Arc', 'Yes'],
        ],
      },
      { type: 'p', text: 'The contract does not store names, emails, serials, IMEI, invoices, photos or document contents.' },
      { type: 'h3', text: 'Why fingerprints do not leak data' },
      {
        type: 'p',
        text: 'Every field is hashed with its own random salt, so an outsider cannot guess values (for example by trying common prices) from the public fingerprint. Salts exist only in your browser and in passport links you create yourself.',
      },
      { type: 'h3', text: 'Who controls a record' },
      {
        type: 'ul',
        items: [
          'The first wallet to anchor a product becomes that product\'s controller on the contract. Only that wallet can add later events.',
          'The contract has no admin, cannot be upgraded, accepts no funds, and has no way to transfer control or delete.',
          'The controller is the account managing the digital record. It is not proof of legal ownership of the physical device.',
          'Your wallet\'s private key never passes through the app. The wallet signs every transaction.',
          'Google wallets are created by Circle using MPC: the key is split, and only you (through your Google account and PIN) can authorize a transaction. The app and Circle cannot send transactions on your behalf. The Circle API key lives only on the server, never in the browser.',
          'After Google sign-in the app shows your Google name and email. They are kept only in a short-lived cookie in your browser and are never sent to our server.',
          'If you lose access to your Google account or forget your PIN, nobody can recover a Google wallet, including us and Circle. A Google wallet and an EVM wallet have different addresses, so they are separate workspaces.',
        ],
      },
      { type: 'h3', text: 'Passport links' },
      {
        type: 'ul',
        items: [
          'For a short link like /p/id#key, the passport is encrypted in your browser with AES-GCM. Only ciphertext is uploaded; the decryption key is after the # and is not sent in the HTTP request.',
          'The passport holds the fields you chose to reveal, plus the salts of those fields so a viewer can verify them. Hidden fields appear only as fingerprints that cannot be reversed.',
          'Viewers see the essential fields right on the page. Secondary fields and verification details sit in a Details window that opens on click.',
          'If the short-link service is unavailable, the app creates a full link: the passport payload is compressed and Base64URL-encoded after the #, not encrypted. Anyone with the complete link can open the fields you chose to reveal, so share it carefully.',
          'Anyone with the link can read the revealed fields, so share it only with people you trust. Sensitive fields (serial suffix, seller, price, document names, repair cost, terms, reasons) are hidden by default.',
          'A short link does not open without the part after the #, so copy the whole link. Short links expire after 180 days.',
        ],
      },
      { type: 'h3', text: 'Encrypted backup' },
      {
        type: 'ul',
        items: [
          'The backup is encrypted on your device (AES-256-GCM, key derived from your passphrase with 600,000 rounds of PBKDF2). The server only keeps the ciphertext, your wallet address, the size and the time. The passphrase never leaves the browser and is not stored anywhere.',
          'If you forget the backup passphrase, nobody can open the backup, including us. The records on your device are not affected.',
          'The server only lets a wallet read or write its own backup after that wallet proves control: an EVM wallet signs a message, a Google wallet proves it through Circle.',
          'Merge restore keeps both sides and never loses a confirmed anchor. If the backup was changed from another device, the app reports a conflict instead of overwriting it.',
          'Automatic backup stays blocked until you restore or choose to overwrite the existing backup, so an empty device cannot wipe a good backup.',
        ],
      },
    ],
  },
  {
    id: 'limits',
    title: 'Limits to know',
    blocks: [
      {
        type: 'ul',
        items: [
          'Data lives in the browser. Clearing browser data or switching device loses local records unless you back them up: turn on the encrypted backup in Settings, or export JSON. Fingerprints on Arc last forever but cannot rebuild the content.',
          'Public metadata: anyone can see which wallet anchored, when, and how many events a product has, though not the content.',
          'Product key race: while the first anchor transaction is pending, a network observer could in theory send a transaction with the same product key to claim control. The risk is low because the key is a random number not revealed before anchoring, but there is no complete protection.',
          'No document authentication: attached files are only hashed, not checked to be genuine.',
          'Testnet only: test network, test USDC, no real funds. Testnet data can be reset.',
          'Not independently audited: the contract passed automated review with no material findings, which does not replace a third-party audit before real use.',
        ],
      },
    ],
  },
  {
    id: 'guide',
    title: 'How to use it',
    blocks: [
      { type: 'h3', text: 'Get started' },
      {
        type: 'ol',
        items: [
          'Choose how to sign in: "Sign in with Google" (nothing to install, set a PIN once) or "Connect an EVM wallet" (needs a wallet such as MetaMask).',
          'Google sign-in does not run inside the Arc Studio preview (Google blocks sign-in in embedded frames). Deploy the app to a public address and sign in there; the EVM wallet works in the preview.',
          'If your wallet is on another network, press "Switch to Arc Testnet".',
          'With an EVM wallet you need test USDC for gas when anchoring: use the "Get test USDC" button in the Arc Studio sidebar. A Google wallet does not.',
          'Switch language with the VI | EN buttons in the top bar.',
        ],
      },
      { type: 'h3', text: 'Register a product' },
      {
        type: 'ol',
        items: [
          'Go to "My products" or "Overview" and press "Add product".',
          'Fill in the name (required), category, brand, model and variant.',
          'Enter only the last few characters of the serial, never the full serial or IMEI.',
          'Fill in Purchase and attach a receipt if you have one.',
          'Fill in Warranty. Enter months and start date and the end date is calculated.',
          'Press "Create record". You can also press "Load sample products" to try the app.',
        ],
      },
      { type: 'h3', text: 'Manage a product' },
      {
        type: 'ul',
        items: [
          'Overview: product details, purchase, reminders, corrections, archive.',
          'Warranty: view or update the warranty. Updates create a new event.',
          'Repairs: add a repair with issue, result, cost and invoice.',
          'Documents: add device photos (the first one is the cover), receipt photos and see the SHA-256 fingerprint. Tap a photo to view it larger.',
          'Timeline: lifecycle events, where you anchor and verify.',
          'Share: create a passport link.',
        ],
      },
      { type: 'h3', text: 'Warranty reminders' },
      {
        type: 'p',
        text: 'In a product\'s Overview tab, turn reminders on and pick how many days before expiry (60, 30, 14, 7, 3, 1). Alerts appear on the bell in the top bar, the Warranty calendar page and the Needs attention list on Overview. Reminders only show inside the app and send no outside notifications.',
      },
      { type: 'h3', text: 'Anchor events on Arc' },
      {
        type: 'ol',
        items: [
          'Open a product and go to the Timeline tab.',
          'Press "Anchor on Arc" on an event, or "Anchor pending events" to anchor them all in order.',
          'Confirm the transaction in your wallet.',
          'Wait for the status to become "Confirmed on Arc". There is a link to the transaction on the explorer.',
        ],
      },
      { type: 'p', text: 'Events must be anchored in order. If it fails or you cancel the signature, the event stays as it was and you can retry.' },
      { type: 'h3', text: 'Verify' },
      {
        type: 'ul',
        items: [
          'In the Timeline: press "Verify on Arc" on an event, or "Verify all events".',
          'The Verify on Arc page lists every event of every product and checks them in bulk.',
          'Results: Match, Mismatch (the record differs from what was anchored) or Not anchored.',
        ],
      },
      { type: 'h3', text: 'Share a passport' },
      {
        type: 'ol',
        items: [
          'Open a product and go to the Share tab.',
          'Pick "Public summary" (hides sensitive fields) or "Reveal everything", then tick or untick individual fields.',
          'Press "Create share link", copy it and send it to the recipient.',
          'The recipient opens the link with no wallet and sees whether each event matches Arc.',
        ],
      },
      {
        type: 'p',
        text: 'To open a passport you received: go to Shared passports, paste the link and press "Open passport". Events that are not anchored show as "Not anchored" to viewers.',
      },
      { type: 'h3', text: 'Flowchart and activity' },
      {
        type: 'p',
        text: 'The Flowchart tab draws every step of the app. Steps you have done light up with a count and the last time. Click a step to filter the Activity timeline below by that step or by product.',
      },
      { type: 'h3', text: 'Data and settings' },
      {
        type: 'ul',
        items: [
          'Export data (JSON): back up all records. Turn on the private salts option only if you store the file somewhere safe, because salts let you rebuild passport links.',
          'Reset demo data: deletes every record and activity entry stored in this browser for this wallet. Data already anchored on Arc cannot be deleted.',
        ],
      },
    ],
  },
  {
    id: 'ask-ai',
    title: 'Ask AI',
    blocks: [
      {
        type: 'p',
        text: 'Open the Ask AI button at the bottom of the screen. The assistant is limited to OpenWarranty questions, such as adding a device, anchoring events, verifying a passport or backing up data.',
      },
      { type: 'h3', text: 'Choose a provider' },
      {
        type: 'ul',
        items: [
          'Open Settings > Ask AI provider to choose Groq, Google Gemini, OpenRouter, Cloudflare Workers AI or a configured custom OpenAI-compatible provider. The list only shows providers whose credentials are configured on the backend; your choice is saved in this browser.',
          'API keys, endpoints and model names are controlled by the server. Users do not need to enter an API key in Settings. The project owner adds provider credentials as server secrets once; after that, users can switch providers in Settings without redeploying the function.',
          'Free quotas depend on the service and model. OpenRouter free models have per-minute and daily limits; Cloudflare Workers AI includes 10,000 free Neurons per day; Gemini has a limited free tier depending on model and region. Check the live pricing pages before relying on a provider for ongoing use.',
          'Privacy note: Google may use content sent through the Gemini free tier to improve its products. Data handling and retention policies differ by provider.',
        ],
      },
      { type: 'h3', text: 'RAG and DApp scope gate' },
      {
        type: 'ul',
        items: [
          'Before calling a model, Ask AI retrieves up to three relevant passages from the bilingual OpenWarranty Docs using weighted keyword retrieval (TF-IDF-style scoring). Only those passages are sent as product context.',
          'A question must match enough terms from real DApp features or workflows. Merely mentioning generic words such as Arc, wallet or product is not enough to pass the scope gate.',
          'When relevant evidence is not found, Ask AI refuses in the browser and does not send the question to an AI provider. The backend independently checks overlap between the question and the supplied Docs context before proxying a request. Examples that are blocked include weather, Bitcoin/token prices, political news, airdrop farming, general coding requests and unrelated everyday questions.',
          'This is keyword-based RAG, not an embedding/vector database. If a valid DApp question is blocked, rephrase it with the exact feature or action, such as "restore an encrypted backup" or "why is an event not anchored?".',
        ],
      },
      { type: 'h3', text: 'Two answer modes' },
      {
        type: 'ul',
        items: [
          'Without an AI model configured, questions are handled in your browser using built-in how-to answers, the bilingual docs and calculations over your local records. No question or record summary is sent to an AI provider.',
          'When a model is configured on the backend, documentation questions may send your question, relevant Docs passages and up to six recent chat messages to the configured AI provider so follow-up questions have context. Answers link to the Docs sections used as sources.',
          'Supported questions about your device counts, warranties, repairs or anchoring status are answered from browser data where possible, without sending the records to the model.',
        ],
      },
      { type: 'h3', text: 'Sharing record data with the model' },
      {
        type: 'ul',
        items: [
          'Include a summary of my records is off by default. Only when you enable it does the app send a summary containing device names, categories, warranty status/end dates and event, confirmed-anchor and repair counts.',
          'The summary does not include serial numbers, purchase prices, sellers, attachment contents, wallet keys or backup passphrases in the summary. Do not type secrets into the question itself, because chat text is sent to the AI provider in model mode.',
          'OpenWarranty does not store question or answer content in its backend. Requests are still processed by the AI provider you configure and are subject to that provider\'s data policy. Do not enter seed phrases, private keys, passwords or sensitive information.',
        ],
      },
      { type: 'note', text: 'Ask AI cannot operate your wallet, submit transactions or independently read all data on your device. It only uses your question, Docs context and the summary you explicitly choose to share.' },
    ],
  },
  {
    id: 'trouble',
    title: 'Troubleshooting',
    blocks: [
      {
        type: 'table',
        head: ['Situation', 'What to do'],
        rows: [
          ['Cannot connect a wallet', 'Install an EVM wallet extension in your browser and reload the page'],
          ['Wrong network warning', 'Press "Switch to Arc Testnet"'],
          ['Not enough USDC for gas', 'Use "Get test USDC" in the sidebar, then retry'],
          ['Product was anchored by a different wallet', 'Switch back to the wallet that anchored it'],
          ['Event stuck on "Waiting for confirmation"', 'Reopen the page, the app rechecks the transaction'],
          ['Verification says "Does not match"', 'The record differs from what was anchored. Check whether the data changed after anchoring'],
          ['Records missing on a new device', 'Local data does not sync between devices. Use a JSON export to back up'],
        ],
      },
    ],
  },
  {
    id: 'tech',
    title: 'Technical details',
    blocks: [
      { type: 'contract' },
      {
        type: 'ul',
        items: [
          'Gas is paid in USDC. Test faucet: https://faucet.circle.com',
          'For each event the contract stores: product key, event key, fingerprint, previous event key, sequence number, event type, time and the anchoring wallet.',
          'Event types: product registered, purchase recorded, warranty created, warranty updated, repair recorded, document added, record corrected, product archived.',
        ],
      },
    ],
  },
]
