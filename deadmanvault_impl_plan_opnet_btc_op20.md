# Implementation Plan — DeadmanVault (Inheritance + Emergency Unlock) on OP_NET (Bitcoin L1)
**Target:** Claude Code / Codex (agentic implementation)  
**Network:** OP_NET **testnet**  
**Assets supported (MVP):**
- **BTC (sats)**
- **OP_20 tokens** (at least 1 token configured)

---

## 1) Product Goal (MVP)
Create a Bitcoin L1 “dead man’s switch” vault:
- Owner deposits **BTC and/or OP_20** into a vault
- Owner must periodically prove they’re active via **heartbeat**
- If owner misses the deadline, the **heir** can claim the funds
- Optional: emergency freeze to protect funds if owner suspects compromise

---

## 2) High-Level Architecture
### Smart Contracts (OP_NET AssemblyScript → WASM)
- `DeadmanVault` (core vault logic + claiming)
- Optional `TokenAdapter` helper, or direct OP_20 calls from `DeadmanVault`

### Backend (Node/TS, Express or Fastify)
- Stores UX metadata (vault display name, created vault ids for a user)
- Indexes contract state + tracks balances (BTC UTXOs + OP_20 balances)
- Provides REST endpoints for the frontend
- Runs a lightweight watcher for status updates (optional; frontend can also poll)

### Frontend (React/Vite)
- Create vault / View vault / Heartbeat / Claim
- Countdown timer and status badges
- Deposit instructions (address / QR)
- For OP_20: “Transfer to vault” UX

---

## 3) Core Concepts & States
### Vault states
- `ACTIVE` — owner can heartbeat; heir cannot claim
- `CLAIMABLE` — deadline passed; heir can claim
- `CLAIMED` — funds already claimed
- `EMERGENCY` (optional) — owner triggered freeze; only emergency path allowed

### Time parameters
- `heartbeatIntervalSec` — allow small values for testnet demo (e.g., 120s)
- `gracePeriodSec` — optional small grace (e.g., 30s)
- `bigChangeDelaySec` — optional delay when changing heir/interval (recommended)

---

## 4) Smart Contract Design (DeadmanVault)

### 4.1 Storage layout (suggested)
Use explicit persistent storage patterns (`Stored*` types).

Per vault (keyed by `vaultId`):
- `owner: Address`
- `heir: Address`
- `status: u8` (ACTIVE=1, CLAIMABLE=2, CLAIMED=3, EMERGENCY=4)
- `heartbeatIntervalSec: u64`
- `lastHeartbeatSec: u64`
- `createdAtSec: u64`
- `btcDepositAddress` (string) or internal vault key (depending on OP_NET model)
- `trackedOp20: Array<TokenId>` (optional allowlist per vault)

Global:
- `vaultCounter: u64`
- `ownerToVaultIds: Map<Address, Array<u64>>` (optional index)
- `heirToVaultIds: Map<Address, Array<u64>>` (optional index)

Events (recommended):
- `VaultCreated(vaultId, owner, heir, intervalSec)`
- `Heartbeat(vaultId, ts)`
- `BecameClaimable(vaultId, ts)`
- `ClaimedBTC(vaultId, heir, sats)`
- `ClaimedOP20(vaultId, heir, tokenId, amount)`
- `EmergencyTriggered(vaultId, ts)`
- `HeirUpdated(vaultId, oldHeir, newHeir)`

### 4.2 Public methods (MVP)
1) `createVault(heir: Address, heartbeatIntervalSec: u64): u64`
   - Validate: heir != 0, heir != sender, interval >= MIN_INTERVAL
   - Initialize state; set `lastHeartbeatSec = now`
   - Return vaultId, emit `VaultCreated`

2) `heartbeat(vaultId: u64): void`
   - onlyOwner
   - require status == ACTIVE
   - set `lastHeartbeatSec = now`
   - emit `Heartbeat`

3) `refreshClaimable(vaultId: u64): void`
   - anyone can call
   - if status == ACTIVE and now > lastHeartbeat + interval + grace → set CLAIMABLE; emit `BecameClaimable`

4) `claimBTC(vaultId: u64, to: Address): void`
   - onlyHeir
   - require claimable (or call `refreshClaimable` internally)
   - transfer BTC held by the vault to `to`
   - emit `ClaimedBTC`
   - if no assets remain → mark CLAIMED

5) `claimOP20(vaultId: u64, tokenId: TokenId, to: Address, amount: u256): void`
   - onlyHeir
   - require claimable
   - transfer OP_20 from vault to `to` (full balance or specified)
   - emit `ClaimedOP20`
   - if no assets remain → mark CLAIMED

### 4.3 Optional methods (recommended if time)
6) `triggerEmergency(vaultId: u64): void`
   - onlyOwner
   - set status EMERGENCY
   - emit `EmergencyTriggered`

7) `rescueTo(vaultId: u64, safeTo: Address): void`
   - onlyOwner
   - require status EMERGENCY
   - optionally enforce timelock from trigger
   - send BTC + OP_20 to safeTo
   - mark CLAIMED

8) `setHeir(vaultId: u64, newHeir: Address): void`
   - onlyOwner
   - recommend: delayed update (pending + effectiveAt)

---

## 5) Deposits & Asset Handling (BTC + OP_20)

### 5.1 BTC deposits (choose one MVP approach)
**Approach A (simplest UX):**
- Each vault has a **deposit address** controlled by the contract/vault mechanism.
- UI shows “Deposit BTC” address + QR.
- Backend watches the address for UTXOs and displays balance.

**Approach B (explicit contract deposit method):**
- `depositBTC(vaultId)` is a contract call built as a transaction that sends sats into the vault context.
- Use OP_NET transaction builder to construct the tx.

Pick whichever matches your existing OP_NET tooling; keep UI stable.

### 5.2 OP_20 deposits (MVP)
Recommended:
- Users **transfer OP_20 tokens directly to the vault address** (like sending ERC20 to a contract).
- Vault later transfers out to heir on claim.

Alternative:
- approve + transferFrom (more steps; skip for MVP unless your template already supports it).

---

## 6) Backend Implementation

### 6.1 Database (SQLite)
Tables:
- `vaults`:
  - `vaultId` (pk)
  - `ownerAddress`
  - `heirAddress`
  - `status`
  - `heartbeatIntervalSec`
  - `createdAt`
  - `lastHeartbeatSec` (cached)
  - `depositAddress` (btc/vault address if applicable)
- `vault_assets`:
  - `vaultId`
  - `assetType` (`BTC` | `OP20`)
  - `tokenId` (nullable)
  - `balance` (string)
  - `updatedAt`

### 6.2 Chain adapters (keep isolated)
`server/src/chain/opnetProvider.ts`
- connect to `https://testnet.opnet.org`

`server/src/chain/btcWatcher.ts`
- `getUtxos(address): Utxo[]`
- `getConfirmations(txId): number`

`server/src/chain/op20Adapter.ts`
- `getTokenBalance(tokenId, address): string`
- `transfer(tokenId, to, amount)` (only if claim not fully handled inside the vault contract)

### 6.3 Backend REST API (MVP)
- `POST /api/vaults`
  - body: `{ heirAddress, heartbeatIntervalSec }`
  - calls contract `createVault`, stores metadata, returns `{ vaultId, depositAddress }`
- `GET /api/vaults/:id`
  - returns: contract state snapshot + BTC balance + OP_20 balances + countdown
- `POST /api/vaults/:id/heartbeat`
  - calls contract `heartbeat`
- `POST /api/vaults/:id/refresh`
  - calls `refreshClaimable`
- `POST /api/vaults/:id/claim/btc`
  - body: `{ toAddress }`
  - calls `claimBTC`
- `POST /api/vaults/:id/claim/op20`
  - body: `{ tokenId, toAddress, amount }`
  - calls `claimOP20`

### 6.4 Watcher job (recommended)
Runs every 10–20s:
- Refresh vault status (read state; optionally auto-call refreshClaimable)
- Update BTC UTXO balances for deposit addresses
- Update OP_20 balances for configured tokens

---

## 7) Frontend Implementation (React)

### 7.1 Routes / Pages
1) **Create Vault**
- inputs: heir address, heartbeat interval (presets: 2m / 10m / 1h / 1d)
- create → redirect to `/vault/:id`

2) **Vault Dashboard**
- status badge: ACTIVE / CLAIMABLE / CLAIMED / EMERGENCY
- countdown: “Next heartbeat due in …”
- CTAs:
  - ACTIVE (owner connected): “I’m alive (Heartbeat)”
  - CLAIMABLE (heir connected): “Claim”
  - Always: “Refresh status”
- balances:
  - BTC balance (sats + BTC)
  - OP_20 balances list
- deposit panel:
  - BTC deposit address + QR
  - OP_20 deposit instructions: token selector + “send tokens to vault address”

3) **Claim**
- BTC claim: “Claim BTC to my address”
- OP_20 claim: select token + amount (“max” button)

4) **Emergency** (optional)
- owner can trigger emergency
- show rescue options

### 7.2 UX requirements
- Poll vault state every 5–10s until CLAIMED
- Copy buttons for addresses/ids
- Show last heartbeat timestamp and next deadline

---

## 8) Security & Edge Cases
- Validate: heir != owner
- Enforce MIN_INTERVAL (except in dev/testnet demo mode)
- Once claimable:
  - MVP policy: cannot be reverted by owner (heir has priority)
- Partial claims:
  - allow claiming BTC and OP_20 separately; mark CLAIMED only when both are zero
- Emergency:
  - emergency should block normal heartbeats/claims unless explicitly allowed

---

## 9) Testing Plan

### Contract unit tests
- createVault initializes correctly
- heartbeat updates lastHeartbeat
- refreshClaimable transitions to CLAIMABLE after deadline
- onlyHeir can claim
- claimBTC and claimOP20 transfer assets and update state

### E2E demo test (testnet)
- Create vault with 2-minute interval
- Deposit small BTC + small OP_20
- Wait until claimable
- Claim from heir wallet and verify funds moved

---

## 10) Definition of Done
- Vault create/heartbeat/claim works on OP_NET testnet
- BTC deposits visible and claimable by heir
- OP_20 deposits visible and claimable by heir
- Countdown and statuses correct
- No private keys stored server-side
- Clean UI suitable for hackathon demo

---

## 11) Suggested Repo Structure
**Contracts**
- `contracts/deadman-vault/`
  - `src/DeadmanVault.ts`
  - `src/storage.ts`
  - `src/events.ts`
  - `tests/DeadmanVault.test.ts`

**Server**
- `server/src/routes/vaults.ts`
- `server/src/services/vaultService.ts`
- `server/src/chain/opnetProvider.ts`
- `server/src/chain/btcWatcher.ts`
- `server/src/chain/op20Adapter.ts`
- `server/src/workers/vaultWatcher.ts`
- DB schema (Prisma/Drizzle)

**Frontend**
- `src/pages/CreateVaultPage.tsx`
- `src/pages/VaultPage.tsx`
- `src/components/Countdown.tsx`
- `src/components/DepositCard.tsx`
- `src/components/AssetBalances.tsx`
- `src/api/vaults.ts`

---

## 12) Build Order (fastest path)
**Day 1**
- Contract skeleton + createVault/heartbeat/refreshClaimable
- UI: create + vault dashboard reading state

**Day 2**
- BTC deposit tracking + claimBTC working
- End-to-end testnet BTC demo

**Day 3**
- OP_20 tracking + claimOP20 working
- Polished UI for deposit/claim

**Day 4 (optional)**
- Emergency mode + timelock rescue
- Events/history + public share link

