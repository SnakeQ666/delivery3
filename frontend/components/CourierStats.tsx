'use client';

import { useAccount, useReadContract, useReadContracts } from 'wagmi';
import { CONTRACT_ADDRESSES } from '@/lib/web3';

export default function CourierStats() {
  const { address } = useAccount();

  // Get courier's accepted order IDs
  const { data: ids } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      { inputs: [{ name: 'courier', type: 'address' }], name: 'getCourierOrders', outputs: [{ name: '', type: 'uint256[]' }], stateMutability: 'view', type: 'function' },
    ],
    functionName: 'getCourierOrders',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const contracts = (ids ? (ids as bigint[]) : []).map((id) => ({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      { inputs: [{ name: 'orderId', type: 'uint256' }], name: 'getOrder', outputs: [{ name: '', type: 'tuple', components: [
        { name: 'id', type: 'uint256' },
        { name: 'sender', type: 'address' },
        { name: 'courier', type: 'address' },
        { name: 'token', type: 'address' },
        { name: 'amount', type: 'uint256' },
        { name: 'originHash', type: 'bytes32' },
        { name: 'destinationHash', type: 'bytes32' },
        { name: 'expireAt', type: 'uint64' },
        { name: 'status', type: 'uint8' },
        { name: 'createdAt', type: 'uint256' },
        { name: 'updatedAt', type: 'uint256' },
      ] }], stateMutability: 'view', type: 'function' },
    ] as const,
    functionName: 'getOrder' as const,
    args: [id] as const,
  }));

  const { data: results, isLoading } = useReadContracts({ contracts, query: { enabled: contracts.length > 0 } });

  const stats = (() => {
    const all = (results || []).filter((r) => r.status === 'success' && r.result).map((r) => r.result as any);
    const total = all.length;
    const inProgress = all.filter((o) => o.status === 1 || o.status === 2 || o.status === 3).length; // Accepted/InTransit/Delivered
    const completed = all.filter((o) => o.status === 4).length;
    const refunded = all.filter((o) => o.status === 5).length;
    return { total, inProgress, completed, refunded };
  })();

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <StatCard label="Total Accepted" value={isLoading ? '—' : String(stats.total)} color="text-blue-700" />
      <StatCard label="In Progress" value={isLoading ? '—' : String(stats.inProgress)} color="text-yellow-700" />
      <StatCard label="Completed" value={isLoading ? '—' : String(stats.completed)} color="text-green-700" />
      <StatCard label="Refunded/Expired" value={isLoading ? '—' : String(stats.refunded)} color="text-red-700" />
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-lg p-4 border border-gray-200 min-w-0 flex flex-col justify-between h-28">
      <p className="text-sm text-gray-600 leading-5 break-words min-h-[40px]">{label}</p>
      <p className={`text-3xl font-semibold mt-2 ${color}`}>{value}</p>
    </div>
  );
}


