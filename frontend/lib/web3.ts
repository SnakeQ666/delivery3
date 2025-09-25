import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { mainnet, sepolia, base, baseSepolia } from 'wagmi/chains';

// Define localhost chain
const localhost = {
  id: 31337,
  name: 'Localhost',
  network: 'localhost',
  nativeCurrency: {
    decimals: 18,
    name: 'Ethereum',
    symbol: 'ETH',
  },
  rpcUrls: {
    default: {
      http: ['http://127.0.0.1:8545'],
    },
    public: {
      http: ['http://127.0.0.1:8545'],
    },
  },
  blockExplorers: {
    default: { name: 'Local', url: 'http://localhost:8545' },
  },
  testnet: true,
} as const;

export const config = getDefaultConfig({
  appName: 'Delivery3 DApp',
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || 'your-project-id',
  chains: [
    localhost,
    mainnet,
    sepolia,
    base,
    baseSepolia,
  ],
  ssr: true,
});

// Contract addresses (update after deployment)
export const CONTRACT_ADDRESSES = {
  orderManager: process.env.NEXT_PUBLIC_ORDER_MANAGER_ADDRESS,
  escrowVault: process.env.NEXT_PUBLIC_ESCROW_VAULT_ADDRESS,
} as const;

// Supported tokens
export const SUPPORTED_TOKENS = {
  ETH: {
    symbol: 'ETH',
    name: 'Ethereum',
    decimals: 18,
    address: '0x0000000000000000000000000000000000000000', // Native ETH
  },
  USDC: {
    symbol: 'USDC',
    name: 'USD Coin (Mock)',
    decimals: 6,
    address: process.env.NEXT_PUBLIC_USDC_ADDRESS || '0x0000000000000000000000000000000000000000',
  },
} as const;

// Order status mapping
export const ORDER_STATUS = {
  0: 'Created',
  1: 'Accepted',
  2: 'In Transit',
  3: 'Delivered',
  4: 'Completed',
  5: 'Refunded',
  6: 'Disputed',
} as const;

export type OrderStatus = keyof typeof ORDER_STATUS;
