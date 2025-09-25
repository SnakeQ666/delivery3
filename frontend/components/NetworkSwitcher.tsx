'use client';

import { useAccount, useSwitchChain } from 'wagmi';
import { switchToLocalhostNetwork } from '@/lib/networks';

export function NetworkSwitcher() {
  const { chain } = useAccount();
  const { switchChain } = useSwitchChain();

  const handleSwitchToLocalhost = async () => {
    try {
      await switchToLocalhostNetwork();
    } catch (error) {
      console.error('Failed to switch network:', error);
    }
  };

  if (!chain) {
    return null;
  }

  const isLocalhost = chain.id === 31337;

  if (isLocalhost) {
    return (
      <div className="flex items-center space-x-2 text-green-600">
        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
        <span className="text-sm font-medium">Localhost Network</span>
      </div>
    );
  }

  return (
    <div className="flex items-center space-x-2">
      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
      <span className="text-sm text-red-600">Wrong Network</span>
      <button
        onClick={handleSwitchToLocalhost}
        className="px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
      >
        Switch to Localhost
      </button>
    </div>
  );
}
