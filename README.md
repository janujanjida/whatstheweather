## What's The Weather

This project supports FHEVM end-to-end, following Zama’s official template:

- Smart contracts store encrypted data using `@fhevm/solidity` types.
- Frontend uses Relayer SDK on testnet to initialize FHEVM, encrypt inputs, and perform user decryption (EIP-712).

Quick start:

1) Backend
- Install: `cd backend && npm i`
- Compile: `npm run build`
- Deploy (Sepolia): set `PRIVATE_KEY`, `SEPOLIA_RPC_URL` in `.env`, then `npm run deploy`
- Export ABI/addresses: `npm run export-abi`

2) Frontend
- Install: `cd ../frontend && npm i`
- Generate ABI: `npm run genabi`
- Dev: `npm run dev` (Relayer SDK loads from CDN; supports Sepolia and 31337 mock)

License: MIT


