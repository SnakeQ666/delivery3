'use client';

import { useAccount, useReadContract, useReadContracts } from 'wagmi';
import { CONTRACT_ADDRESSES } from '@/lib/web3';
import { formatTokenAmount } from '@/lib/tokenUtils';

interface Order {
  id: bigint;
  sender: string;
  courier: string;
  token: string;
  amount: bigint;
  originHash: string;
  destinationHash: string;
  expireAt: bigint;
  status: number;
  createdAt: bigint;
  updatedAt: bigint;
}

export default function MyAcceptedOrders() {
  const { address } = useAccount();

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
      {
        inputs: [{ name: 'orderId', type: 'uint256' }],
        name: 'getOrder',
        outputs: [
          { name: '', type: 'tuple', components: [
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
          ] },
        ],
        stateMutability: 'view',
        type: 'function',
      },
    ] as const,
    functionName: 'getOrder' as const,
    args: [id] as const,
  }));

  const { data: results } = useReadContracts({
    contracts,
    query: { enabled: contracts.length > 0 },
  });

  const orders: Order[] = (results || [])
    .filter((r) => r.status === 'success' && r.result)
    .map((r) => r.result as any);

  if (!address) {
    return (
      <div className="text-center text-gray-600">Connect wallet to view accepted orders</div>
    );
  }

  if (!ids || (ids as bigint[]).length === 0) {
    return (
      <div className="text-gray-500 text-center py-8">
        <p>No accepted orders yet</p>
        <p className="text-sm mt-2">Accept orders from the left panel to see them here</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <div key={order.id.toString()} className="border border-gray-200 rounded-lg p-4">
          <div className="flex justify-between items-start mb-2">
            <h4 className="font-medium">Order #{order.id.toString()}</h4>
            <span className="text-sm text-gray-600">{(() => {
              const formatted = formatTokenAmount(order.amount, order.token);
              return `${formatted.amount} ${formatted.symbol}`;
            })()}</span>
          </div>
          <div className="text-sm text-gray-600 mb-2">
            From: {order.sender.slice(0,6)}...{order.sender.slice(-4)}
          </div>
          <a href={`/orders/${order.id.toString()}`} className="inline-block bg-blue-600 text-white text-sm py-1 px-3 rounded hover:bg-blue-700 transition-colors">View Details</a>
        </div>
      ))}
    </div>
  );
}


