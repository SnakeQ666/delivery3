# Contract Deployment Guide

This guide explains how to deploy contracts and automatically update frontend environment variables.

## Quick Start

### Option 1: Deploy and Update Everything (Recommended)
```bash
# Deploy contracts and update frontend automatically
pnpm run deploy-and-update

# Or for specific network
node scripts/deploy-and-update.js sepolia
```

### Option 2: Step by Step
```bash
# 1. Deploy contracts
pnpm run deploy:local

# 2. Update frontend environment
pnpm run update-frontend
```

## Available Scripts

### Contract Scripts
- `pnpm run compile` - Compile contracts
- `pnpm run test` - Run tests
- `pnpm run deploy:local` - Deploy to localhost
- `pnpm run deploy:sepolia` - Deploy to Sepolia testnet
- `pnpm run node` - Start local blockchain node
- `pnpm run clean` - Clean build artifacts

### Frontend Update Scripts
- `pnpm run update-frontend` - Update frontend environment variables only
- `pnpm run deploy-and-update` - Deploy contracts and update frontend

## Manual Frontend Update

If you need to manually update frontend environment variables:

```bash
# Update frontend environment variables
node scripts/update-frontend-env.js
```

This script will:
1. Read contract addresses from deployment artifacts
2. Update `frontend/env.local` with new addresses
3. Update `frontend/lib/web3.ts` with new default addresses

## Deployment Artifacts

Contract addresses are stored in:
- `deployments/localhost/OrderManager.json`
- `deployments/localhost/EscrowVault.json`

## Environment Variables

The following environment variables are automatically updated:
- `NEXT_PUBLIC_ORDER_MANAGER_ADDRESS`
- `NEXT_PUBLIC_ESCROW_VAULT_ADDRESS`

## Troubleshooting

### Contract Address Mismatch
If you see "Contract address mismatch" errors:
1. Run `pnpm run update-frontend` to sync addresses
2. Restart your frontend development server

### Frontend Not Loading New Addresses
1. Check that `frontend/env.local` has the correct addresses
2. Restart the frontend development server
3. Clear browser cache if needed

### Deployment Fails
1. Make sure you have enough ETH in your account
2. Check that the network is running (for localhost)
3. Verify your private key is correct (for testnets)

## Network Configuration

### Localhost
- Network: `localhost`
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`

### Sepolia Testnet
- Network: `sepolia`
- RPC URL: Configure in `hardhat.config.ts`
- Chain ID: `11155111`

## File Structure

```
contracts/
├── scripts/
│   ├── deploy.ts                 # Main deployment script
│   ├── update-frontend-env.js    # Frontend env updater
│   └── deploy-and-update.js      # Combined deploy + update
├── deployments/
│   └── localhost/                # Deployment artifacts
└── package.json                  # Scripts configuration
```
