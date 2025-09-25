'use client';

import { useMemo, useCallback } from 'react';
import { useAccount, useReadContract } from 'wagmi';
import { CONTRACT_ADDRESSES } from '@/lib/web3';

export enum UserRole {
  None = 0,
  Sender = 1,
  Courier = 2,
  Both = 3,
}

export interface CourierProfile {
  name: string;
  contactInfo: string;
  rating: bigint;
  completedOrders: bigint;
  isActive: boolean;
  joinedAt: bigint;
}

export function useUserRole() {
  const { address, isConnected } = useAccount();

  // Get user role
  const { data: userRole, refetch: refetchRole } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [{ name: 'user', type: 'address' }],
        name: 'getUserRole',
        outputs: [{ name: '', type: 'uint8' }],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'getUserRole',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  // Get courier profile if user is a courier
  const { data: courierProfile, refetch: refetchProfile } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [{ name: 'courier', type: 'address' }],
        name: 'getCourierProfile',
        outputs: [
          {
            name: '',
            type: 'tuple',
            components: [
              { name: 'name', type: 'string' },
              { name: 'contactInfo', type: 'string' },
              { name: 'rating', type: 'uint256' },
              { name: 'completedOrders', type: 'uint256' },
              { name: 'isActive', type: 'bool' },
              { name: 'joinedAt', type: 'uint256' },
            ],
          },
        ],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'getCourierProfile',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address && userRole !== undefined && (userRole === UserRole.Courier || userRole === UserRole.Both),
    },
  });

  const role = userRole as UserRole | undefined;
  const profile = courierProfile as CourierProfile | undefined;

  // Use useMemo to prevent unnecessary recalculations
  const isSender = useMemo(() => role === UserRole.Sender || role === UserRole.Both, [role]);
  const isCourier = useMemo(() => role === UserRole.Courier || role === UserRole.Both, [role]);
  const hasRole = useMemo(() => role !== undefined && role !== UserRole.None, [role]);

  const getRoleText = useCallback((role: UserRole) => {
    switch (role) {
      case UserRole.None:
        return 'No Role';
      case UserRole.Sender:
        return 'Sender';
      case UserRole.Courier:
        return 'Courier';
      case UserRole.Both:
        return 'Sender & Courier';
      default:
        return 'Unknown';
    }
  }, []);

  const getRoleColor = useCallback((role: UserRole) => {
    switch (role) {
      case UserRole.None:
        return 'bg-gray-100 text-gray-800';
      case UserRole.Sender:
        return 'bg-blue-100 text-blue-800';
      case UserRole.Courier:
        return 'bg-green-100 text-green-800';
      case UserRole.Both:
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  }, []);

  return {
    role,
    profile,
    isSender,
    isCourier,
    hasRole,
    isConnected,
    getRoleText,
    getRoleColor,
    refetchRole,
    refetchProfile,
  };
}
