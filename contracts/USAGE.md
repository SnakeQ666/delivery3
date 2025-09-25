# Contract Deployment & Frontend Update Usage

## 🚀 Quick Start

### Method 1: One-Command Deploy & Update (Recommended)
```bash
# Deploy contracts and automatically update frontend
pnpm run deploy-and-update
```

### Method 2: Manual Update with Known Addresses
```bash
# If you already have contract addresses
pnpm run quick-update 0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9 0xa513E6E4b8f2a923D98304ec87F64353C4D5C853
```

## 📋 Available Commands

| Command | Description |
|---------|-------------|
| `pnpm run deploy:local` | Deploy contracts to localhost |
| `pnpm run deploy:sepolia` | Deploy contracts to Sepolia testnet |
| `pnpm run update-frontend` | Update frontend env from deployment files |
| `pnpm run quick-update <addr1> <addr2>` | Update frontend env with known addresses |
| `pnpm run deploy-and-update` | Deploy + update frontend in one command |

## 🔧 Troubleshooting

### Problem: "Contract address mismatch" error
**Solution:**
```bash
# Update frontend with current contract addresses
pnpm run update-frontend
# Then restart frontend server
```

### Problem: "Deployment not found" error
**Solution:**
```bash
# Deploy contracts first
pnpm run deploy:local
# Then update frontend
pnpm run update-frontend
```

### Problem: Frontend not loading new addresses
**Solution:**
1. Check `frontend/env.local` has correct addresses
2. Restart frontend development server
3. Clear browser cache

## 📁 Files Updated

The scripts automatically update:
- `frontend/env.local` - Environment variables
- `frontend/lib/web3.ts` - Default contract addresses

## 🎯 Workflow

1. **Deploy contracts**: `pnpm run deploy:local`
2. **Update frontend**: `pnpm run update-frontend`
3. **Start frontend**: `cd ../frontend && pnpm run dev`
4. **Start backend**: `cd ../backend && pnpm run dev`

Or use the one-command approach:
```bash
pnpm run deploy-and-update
cd ../frontend && pnpm run dev
```

## 📝 Notes

- Always restart frontend server after updating environment variables
- Contract addresses are stored in `deployments/localhost/` directory
- The scripts handle both `.env.local` and `web3.ts` updates automatically
