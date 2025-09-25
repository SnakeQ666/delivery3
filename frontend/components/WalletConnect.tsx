'use client';

import { ConnectButton } from '@rainbow-me/rainbowkit';
import { NetworkSwitcher } from './NetworkSwitcher';
import { useAccount } from 'wagmi';
import { useIsMounted } from '@/hooks/useIsMounted';

export function WalletConnect() {
  const { status } = useAccount();
  const isMounted = useIsMounted();

  // Avoid flashing the connect button during SSR/connecting
  if (!isMounted || status === 'connecting') {
    return <div className="p-4 h-12" />;
  }

  return (
    <div className="flex items-center justify-between p-4">
      <NetworkSwitcher />
      <ConnectButton 
        showBalance={true}
        chainStatus="icon"
        accountStatus={{
          smallScreen: 'avatar',
          largeScreen: 'full',
        }}
      />
    </div>
  );
}
