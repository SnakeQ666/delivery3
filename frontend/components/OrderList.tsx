'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useIsMounted } from '@/hooks/useIsMounted';
import { useAccount, useReadContract, useReadContracts } from 'wagmi';
import { CONTRACT_ADDRESSES, ORDER_STATUS } from '@/lib/web3';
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

interface OrderListProps {
  onRefetchReady?: (refetchFn: () => void) => void;
}

export function OrderList({ onRefetchReady }: OrderListProps) {
  const { address, isConnected, status } = useAccount();
  const isMounted = useIsMounted();
  const [userOrders, setUserOrders] = useState<bigint[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'Created' | 'Accepted' | 'In Transit' | 'Delivered' | 'Completed' | 'Refunded' | 'Disputed'>('all');
  const [sortBy, setSortBy] = useState<'none' | 'amountDesc' | 'amountAsc' | 'expireSoon' | 'expireLate'>('none');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [initializedFromUrl, setInitializedFromUrl] = useState(false);

  // Get user's order IDs
  const { data: orderIds, refetch: refetchOrderIds, error: orderIdsError, isLoading: orderIdsLoading } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [{ name: 'user', type: 'address' }],
        name: 'getUserOrders',
        outputs: [{ name: '', type: 'uint256[]' }],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'getUserOrders',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  // Debug logging for order IDs
  useEffect(() => {
    console.log('🔍 OrderList Debug Info:');
    console.log('  Address:', address);
    console.log('  Contract Address:', CONTRACT_ADDRESSES.orderManager);
    console.log('  Order IDs Loading:', orderIdsLoading);
    console.log('  Order IDs Error:', orderIdsError);
    console.log('  Order IDs Data:', orderIds);
    console.log('  Order IDs Type:', typeof orderIds);
    console.log('  Order IDs Length:', orderIds ? (orderIds as any[]).length : 'N/A');
  }, [address, orderIds, orderIdsLoading, orderIdsError]);

  // Get all order details using useReadContracts
  const contracts = userOrders.map(orderId => ({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [{ name: 'orderId', type: 'uint256' }],
        name: 'orders',
        outputs: [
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
        ],
        stateMutability: 'view',
        type: 'function',
      },
    ] as const,
    functionName: 'orders' as const,
    args: [orderId] as const,
  }));

  const { data: allOrderDetails, refetch: refetchAllOrders, error: orderDetailsError, isLoading: orderDetailsLoading } = useReadContracts({
    contracts,
    query: {
      enabled: userOrders.length > 0,
    },
  });

  // Debug logging for order details
  useEffect(() => {
    console.log('📋 Order Details Debug Info:');
    console.log('  User Orders:', userOrders);
    console.log('  User Orders Length:', userOrders.length);
    console.log('  Contracts Length:', contracts.length);
    console.log('  Order Details Loading:', orderDetailsLoading);
    console.log('  Order Details Error:', orderDetailsError);
    console.log('  Order Details Data:', allOrderDetails);
    console.log('  Order Details Type:', typeof allOrderDetails);
    console.log('  Order Details Length:', allOrderDetails ? allOrderDetails.length : 'N/A');
  }, [userOrders, contracts, allOrderDetails, orderDetailsLoading, orderDetailsError]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetchOrderIds();
      await refetchAllOrders();
    } finally {
      setRefreshing(false);
    }
  }, [refetchOrderIds, refetchAllOrders]);

  useEffect(() => {
    if (orderIds) {
      setUserOrders(orderIds as bigint[]);
    }
  }, [orderIds]);

  useEffect(() => {
    console.log('🔄 Processing Order Details:');
    console.log('  All Order Details:', allOrderDetails);
    console.log('  All Order Details Length:', allOrderDetails ? allOrderDetails.length : 'N/A');
    
    if (allOrderDetails && allOrderDetails.length > 0) {
      console.log('  Processing orders...');
      
      const processedOrders = allOrderDetails
        .filter(result => {
          console.log('  Filtering result:', result);
          return result.status === 'success' && result.result;
        })
        .map(result => {
          const order = result.result as any;
          console.log('  Processing order:', order);
          return {
            id: order[0],
            sender: order[1],
            courier: order[2],
            token: order[3],
            amount: order[4],
            originHash: order[5],
            destinationHash: order[6],
            expireAt: order[7],
            status: order[8],
            createdAt: order[9],
            updatedAt: order[10],
          };
        });
      
      console.log('  Processed Orders:', processedOrders);
      console.log('  Processed Orders Length:', processedOrders.length);
      setOrders(processedOrders);
    } else {
      console.log('  No order details to process');
      setOrders([]);
    }
  }, [allOrderDetails]);

  // Expose refetch function to parent component
  useEffect(() => {
    if (onRefetchReady) {
      onRefetchReady(handleRefresh);
    }
  }, [onRefetchReady, handleRefresh]);

  // Initialize filters from URL once
  useEffect(() => {
    if (initializedFromUrl) return;
    const s = searchParams?.get('status');
    const sort = searchParams?.get('sort');
    if (s && ['all','Created','Accepted','In Transit','Delivered','Completed','Refunded','Disputed'].includes(s)) {
      setStatusFilter(s as any);
    }
    if (sort && ['none','amountDesc','amountAsc','expireSoon','expireLate'].includes(sort)) {
      setSortBy(sort as any);
    }
    setInitializedFromUrl(true);
  }, [searchParams, initializedFromUrl]);

  // Sync filters to URL on change
  useEffect(() => {
    if (!initializedFromUrl) return;
    const params = new URLSearchParams(searchParams?.toString());
    params.set('status', statusFilter);
    params.set('sort', sortBy);
    router.replace(`${pathname}?${params.toString()}`);
  }, [statusFilter, sortBy, router, pathname, searchParams, initializedFromUrl]);

  // Compute filtered & sorted list (must be declared before any early returns to keep hook order stable)
  const filteredSortedOrders = useMemo(() => {
    let list = orders;
    if (statusFilter !== 'all') {
      const map: Record<string, number> = {
        'Created': 0,
        'Accepted': 1,
        'In Transit': 2,
        'Delivered': 3,
        'Completed': 4,
        'Refunded': 5,
        'Disputed': 6,
      };
      list = list.filter((o) => o.status === map[statusFilter]);
    }
    switch (sortBy) {
      case 'amountDesc':
        list = [...list].sort((a, b) => Number(b.amount) - Number(a.amount));
        break;
      case 'amountAsc':
        list = [...list].sort((a, b) => Number(a.amount) - Number(b.amount));
        break;
      case 'expireSoon':
        list = [...list].sort((a, b) => Number(a.expireAt) - Number(b.expireAt));
        break;
      case 'expireLate':
        list = [...list].sort((a, b) => Number(b.expireAt) - Number(a.expireAt));
        break;
      default:
        break;
    }
    return list;
  }, [orders, statusFilter, sortBy]);

  const exportCsv = useCallback(() => {
    const toISO = (secs: number | bigint) => new Date(Number(secs) * 1000).toISOString();
    const rows = filteredSortedOrders.map((o) => ({
      orderId: o.id.toString(),
      sender: o.sender,
      courier: o.courier === '0x0000000000000000000000000000000000000000' ? 'Not assigned' : o.courier,
      amountFormatted: (() => {
        const formatted = formatTokenAmount(o.amount, o.token);
        return `${formatted.amount} ${formatted.symbol}`;
      })(),
      status: ORDER_STATUS[o.status as keyof typeof ORDER_STATUS],
      createdAtISO: toISO(o.createdAt),
      updatedAtISO: toISO(o.updatedAt),
      expireAtISO: toISO(o.expireAt),
    }));
    const header = Object.keys(rows[0] || { orderId: '', sender: '', courier: '', amountFormatted: '', status: '', createdAtISO: '', updatedAtISO: '', expireAtISO: '' });
    const csv = [header.join(','), ...rows.map(r => header.map(k => `"${String((r as any)[k] ?? '')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-orders.csv';
    a.click();
    URL.revokeObjectURL(url);
  }, [filteredSortedOrders]);

  const copyShareLink = useCallback(() => {
    if (typeof window === 'undefined') return;
    navigator.clipboard.writeText(window.location.href);
  }, []);

  if (!isMounted || status === 'connecting' || status === 'reconnecting') {
    return (
      <div className="text-center p-6 min-h-[420px] flex items-center justify-center" />
    );
  }

  if (!isConnected) {
    return (
      <div className="text-center p-6 min-h-[420px] flex items-center justify-center">
        <p className="text-gray-600">Please connect your wallet to view orders</p>
      </div>
    );
  }

  // Debug logging for render state
  console.log('🎨 OrderList Render Debug:');
  console.log('  User Orders Length:', userOrders.length);
  console.log('  Orders Length:', orders.length);
  console.log('  Orders Data:', orders);
  console.log('  Is Connected:', isConnected);
  console.log('  Address:', address);

  if (userOrders.length === 0) {
    console.log('  Rendering: No orders found');
    return (
      <div className="text-center p-6 min-h-[420px] flex items-center justify-center">
        <p className="text-gray-600">No orders found. Create your first order!</p>
        <div className="mt-2 text-sm text-gray-500">
          <p>Debug: User orders length: {userOrders.length}</p>
          <p>Debug: Orders length: {orders.length}</p>
        </div>
      </div>
    );
  }


  console.log('  Rendering: Orders list with', orders.length, 'orders');

  return (
    <div className="space-y-4 min-h-[420px]">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3">
        <h3 className="text-lg font-semibold">Your Orders ({orders.length})</h3>
        <div className="flex flex-wrap gap-2 items-center">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="px-2 py-1 border rounded text-sm">
            <option value="all">All Status</option>
            <option value="Created">Created</option>
            <option value="Accepted">Accepted</option>
            <option value="In Transit">In Transit</option>
            <option value="Delivered">Delivered</option>
            <option value="Completed">Completed</option>
            <option value="Refunded">Refunded</option>
            <option value="Disputed">Disputed</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="px-2 py-1 border rounded text-sm">
            <option value="none">Sort: Default</option>
            <option value="amountDesc">Amount ↓</option>
            <option value="amountAsc">Amount ↑</option>
            <option value="expireSoon">Expire Soon</option>
            <option value="expireLate">Expire Late</option>
          </select>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200 disabled:opacity-50"
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            onClick={exportCsv}
            className="px-3 py-1 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200"
          >
            Export CSV
          </button>
          <button
            onClick={copyShareLink}
            className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
          >
            Copy Share Link
          </button>
        </div>
      </div>
      {filteredSortedOrders.map((order) => {
        console.log('  Rendering order:', order);
        return (
        <div key={order.id.toString()} className="bg-white border rounded-lg p-4">
          <div className="flex justify-between items-start mb-2">
            <h4 className="font-medium">Order #{order.id.toString()}</h4>
            <span className={`px-2 py-1 rounded text-xs ${
              order.status === 0 ? 'bg-yellow-100 text-yellow-800' :
              order.status === 1 ? 'bg-blue-100 text-blue-800' :
              order.status === 2 ? 'bg-purple-100 text-purple-800' :
              order.status === 3 ? 'bg-green-100 text-green-800' :
              order.status === 4 ? 'bg-green-100 text-green-800' :
              order.status === 5 ? 'bg-red-100 text-red-800' :
              order.status === 6 ? 'bg-purple-100 text-purple-800' :
              'bg-gray-100 text-gray-800'
            }`}>
              {ORDER_STATUS[order.status as keyof typeof ORDER_STATUS]}
            </span>
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-600">Amount:</p>
              <p className="font-medium">
                {(() => {
                  const formatted = formatTokenAmount(order.amount, order.token);
                  return `${formatted.amount} ${formatted.symbol}`;
                })()}
              </p>
            </div>
            <div>
              <p className="text-gray-600">Created:</p>
              <p className="font-medium">
                {new Date(Number(order.createdAt) * 1000).toLocaleDateString()}
              </p>
            </div>
            <div>
              <p className="text-gray-600">Expires:</p>
              <p className="font-medium">
                {new Date(Number(order.expireAt) * 1000).toLocaleDateString()}
              </p>
            </div>
            <div>
              <p className="text-gray-600">Courier:</p>
              <p className="font-medium">
                {order.courier === '0x0000000000000000000000000000000000000000' 
                  ? 'Not assigned' 
                  : `${order.courier.slice(0, 6)}...${order.courier.slice(-4)}`
                }
              </p>
            </div>
          </div>
          
          <div className="mt-3 pt-3 border-t">
            <p className="text-gray-600 text-sm">Location Hashes:</p>
            <div className="flex gap-4 text-xs mb-3">
              <span>Origin: {order.originHash.slice(0, 10)}...</span>
              <span>Dest: {order.destinationHash.slice(0, 10)}...</span>
            </div>
            <a 
              href={`/orders/${order.id.toString()}`}
              className="inline-block bg-blue-600 text-white text-sm py-1 px-3 rounded hover:bg-blue-700 transition-colors"
            >
              View Details
            </a>
          </div>
        </div>
        );
      })}
    </div>
  );
}
