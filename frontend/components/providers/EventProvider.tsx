'use client';

import { ReactNode, useEffect } from 'react';
import { usePublicClient } from 'wagmi';
import { CONTRACT_ADDRESSES } from '@/lib/web3';
import { useQueryClient } from '@tanstack/react-query';

type EventProviderProps = { children: ReactNode };

export function EventProvider({ children }: EventProviderProps) {
  const publicClient = usePublicClient();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!publicClient) return;

    const orderManager = CONTRACT_ADDRESSES.orderManager as `0x${string}`;

    const unsubs: Array<() => void> = [];

    const topics = [
      // keccak256 of event signatures; viem can filter by event ABI but for brevity we subscribe to all logs per address
      // fallback to address-only subscription
    ];

    const unwatch = publicClient.watchContractEvent({
      address: orderManager,
      abi: [
        { type: 'event', name: 'OrderCreated', inputs: [
          { indexed: true, name: 'orderId', type: 'uint256' },
          { indexed: true, name: 'sender', type: 'address' },
          { indexed: false, name: 'token', type: 'address' },
          { indexed: false, name: 'amount', type: 'uint256' },
          { indexed: false, name: 'originHash', type: 'bytes32' },
          { indexed: false, name: 'destinationHash', type: 'bytes32' },
          { indexed: false, name: 'expireAt', type: 'uint64' },
        ] },
        { type: 'event', name: 'OrderAccepted', inputs: [
          { indexed: true, name: 'orderId', type: 'uint256' },
          { indexed: true, name: 'courier', type: 'address' },
          { indexed: false, name: 'timestamp', type: 'uint256' },
        ] },
        { type: 'event', name: 'OrderPicked', inputs: [
          { indexed: true, name: 'orderId', type: 'uint256' },
          { indexed: true, name: 'courier', type: 'address' },
          { indexed: false, name: 'timestamp', type: 'uint256' },
        ] },
        { type: 'event', name: 'OrderDelivered', inputs: [
          { indexed: true, name: 'orderId', type: 'uint256' },
          { indexed: true, name: 'courier', type: 'address' },
          { indexed: false, name: 'timestamp', type: 'uint256' },
        ] },
        { type: 'event', name: 'OrderCompleted', inputs: [
          { indexed: true, name: 'orderId', type: 'uint256' },
          { indexed: false, name: 'timestamp', type: 'uint256' },
        ] },
        { type: 'event', name: 'OrderRefunded', inputs: [
          { indexed: true, name: 'orderId', type: 'uint256' },
          { indexed: true, name: 'sender', type: 'address' },
          { indexed: false, name: 'timestamp', type: 'uint256' },
        ] },
      ] as const,
      onLogs() {
        // invalidate common queries; keep simple and effective
        queryClient.invalidateQueries();
      },
    });

    unsubs.push(unwatch);

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [publicClient, queryClient]);

  return <>{children}</>;
}


