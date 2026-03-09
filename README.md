# DeadmanVault

Production-oriented `Next.js` dApp for the OP_NET inheritance vault flow from `deadmanvault_impl_plan_opnet_btc_op20.md`.

## Stack

- `Next.js 16` app router, ready for Vercel
- `@btc-vision/walletconnect` for OP_WALLET / wallet UX
- `opnet` for live contract reads and transaction simulation/sending
- server route for BTC balance lookup through a public testnet explorer

## What is implemented

- Create vault via `createVault(heir, heartbeatIntervalSec)`
- Open any vault by id and poll live status
- Heartbeat, refresh claimability, trigger emergency
- Claim BTC and OP_20 from the connected heir wallet
- Local vault id memory in browser storage
- Optional Neon-backed registry API for owner -> vault ids on Vercel
- Live OP_20 balance reads for configured token contracts
- Environment-based configuration for deployed contract and supported OP_20 tokens
- Contract build and deploy scripts for OP_NET testnet

## Environment

Copy `.env.example` into `.env.local` and set:

- `NEXT_PUBLIC_DEADMANVAULT_CONTRACT_ADDRESS`: deployed DeadmanVault contract
- `NEXT_PUBLIC_OP20_TOKENS`: comma-separated OP_20 contract addresses
- `BTC_EXPLORER_API_BASE`: optional BTC explorer API for testnet balance reads
- `DATABASE_URL`: optional Neon Postgres URL for `/api/vault-registry`
- `DEPLOYER_MNEMONIC`: required for `npm run deploy:contract`

## Run

```bash
npm install
npm run build:contract
npm run deploy:contract
npm run dev
```

## Verify

```bash
npm run typecheck
npm run build:contract
npm run build
```

## Vercel

1. Import the repository into Vercel.
2. Add the environment variables from `.env.example`.
3. Deploy.

The app assumes the deployed OP_NET contract exposes the ABI methods declared in [lib/deadmanvault-abi.ts](/workspace/lib/deadmanvault-abi.ts).
