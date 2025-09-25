'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useIsMounted } from '@/hooks/useIsMounted';
import { useAccount, useReadContract, useReadContracts, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { CONTRACT_ADDRESSES, ORDER_STATUS } from '@/lib/web3';
import { formatTokenAmount } from '@/lib/tokenUtils';
import SuccessModal from './SuccessModal';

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

export function CourierOrderList() {
  const { address, isConnected, status } = useAccount();
  const isMounted = useIsMounted();
  const [availableOrders, setAvailableOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [acceptingOrderId, setAcceptingOrderId] = useState<bigint | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [sortBy, setSortBy] = useState<'amountDesc' | 'amountAsc' | 'expireSoon' | 'expireLate'>('expireSoon');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [initializedFromUrl, setInitializedFromUrl] = useState(false);

  const { writeContract, data: hash, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({
    hash,
  });

  // Get total order count
  const { data: totalOrders } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [],
        name: 'getOrderCount',
        outputs: [{ name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'getOrderCount',
  });

  // Create contracts array for all orders
  const contracts = totalOrders ? Array.from({ length: Number(totalOrders) }, (_, i) => ({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [{ name: 'orderId', type: 'uint256' }],
        name: 'getOrder',
        outputs: [
          {
            name: '',
            type: 'tuple',
            components: [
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
          },
        ],
        stateMutability: 'view',
        type: 'function',
      },
    ] as const,
    functionName: 'getOrder' as const,
    args: [BigInt(i + 1)] as const,
  })) : [];

  // Get all orders
  const { data: allOrders, refetch: refetchAllOrders } = useReadContracts({
    contracts,
    query: {
      enabled: contracts.length > 0,
    },
  });

  // Process orders to find available ones
  useEffect(() => {
    if (allOrders) {
      setLoading(true);
      const available: Order[] = [];
      
      allOrders.forEach((result) => {
        if (result.status === 'success' && result.result) {
          const order = result.result as any;
          
          // getOrder returns a struct, not an array
          const orderData: Order = {
            id: order.id,
            sender: order.sender,
            courier: order.courier,
            token: order.token,
            amount: order.amount,
            originHash: order.originHash,
            destinationHash: order.destinationHash,
            expireAt: order.expireAt,
            status: order.status,
            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
          };
          
          // Check if order is available (status = 0, not expired, not from current user)
          if (orderData.status === 0 && 
              orderData.sender !== address && 
              Number(orderData.expireAt) * 1000 > Date.now()) {
            available.push(orderData);
          }
        }
      });
      
      setAvailableOrders(available);
      setLoading(false);
    }
  }, [allOrders, address, totalOrders]);

  // Handle order acceptance
  const handleAcceptOrder = async (orderId: bigint) => {
    if (!isConnected || !address) {
      setErrorMessage('Please connect your wallet first');
      setShowErrorModal(true);
      return;
    }

    setAcceptingOrderId(orderId);
    
    try {
      writeContract({
        address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
        abi: [
          {
            inputs: [{ name: 'orderId', type: 'uint256' }],
            name: 'acceptOrder',
            outputs: [],
            stateMutability: 'nonpayable',
            type: 'function',
          },
        ],
        functionName: 'acceptOrder',
        args: [orderId],
      });
    } catch (error) {
      console.error('Error accepting order:', error);
      setAcceptingOrderId(null);
    }
  };

  // Handle transaction success
  useEffect(() => {
    if (isSuccess && acceptingOrderId) {
      // Refresh all orders to update the list
      refetchAllOrders();
      setSuccessMessage(`Order ${acceptingOrderId.toString()} accepted successfully!`);
      setShowSuccessModal(true);
      setAcceptingOrderId(null);
    }
  }, [isSuccess, acceptingOrderId, refetchAllOrders]);

  // Handle transaction error
  // Initialize from URL
  useEffect(() => {
    if (initializedFromUrl) return;
    const sort = searchParams?.get('sort');
    if (sort && ['amountDesc','amountAsc','expireSoon','expireLate'].includes(sort)) {
      setSortBy(sort as any);
    }
    setInitializedFromUrl(true);
  }, [searchParams, initializedFromUrl]);

  // Sync to URL
  useEffect(() => {
    if (!initializedFromUrl) return;
    const params = new URLSearchParams(searchParams?.toString());
    params.set('sort', sortBy);
    router.replace(`${pathname}?${params.toString()}`);
  }, [sortBy, router, pathname, searchParams, initializedFromUrl]);

  useEffect(() => {
    if (writeError) {
      setAcceptingOrderId(null);
      setErrorMessage(`Failed to accept order: ${writeError.message}`);
      setShowErrorModal(true);
    }
  }, [writeError]);

  // Compute sorted list BEFORE any early returns to keep hooks order stable
  const sortedAvailable = useMemo(() => {
    let list = availableOrders;
    switch (sortBy) {
      case 'amountDesc':
        list = [...list].sort((a, b) => Number(b.amount) - Number(a.amount));
        break;
      case 'amountAsc':
        list = [...list].sort((a, b) => Number(a.amount) - Number(b.amount));
        break;
      case 'expireLate':
        list = [...list].sort((a, b) => Number(b.expireAt) - Number(a.expireAt));
        break;
      case 'expireSoon':
      default:
        list = [...list].sort((a, b) => Number(a.expireAt) - Number(b.expireAt));
        break;
    }
    return list;
  }, [availableOrders, sortBy]);

  if (!isMounted || status === 'connecting' || status === 'reconnecting') {
    return (
      <div className="text-center p-6 min-h-[420px] flex items-center justify-center" />
    );
  }

  if (!isConnected) {
    return (
      <div className="text-center p-6 min-h-[420px] flex items-center justify-center">
        <p className="text-gray-600">Please connect your wallet to view available orders</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-center p-6 min-h-[420px] flex flex-col items-center justify-center">
        <div className="animate-spin h-8 w-8 border-b-2 border-blue-600 rounded-full"></div>
        <p className="text-gray-600 mt-2">Loading available orders...</p>
      </div>
    );
  }

  

  const exportCsv = () => {
    const toISO = (secs: number | bigint) => new Date(Number(secs) * 1000).toISOString();
    const rows = sortedAvailable.map((o) => ({
      orderId: o.id.toString(),
      sender: o.sender,
      amountFormatted: (() => {
        const formatted = formatTokenAmount(o.amount, o.token);
        return `${formatted.amount} ${formatted.symbol}`;
      })(),
      status: ORDER_STATUS[o.status as keyof typeof ORDER_STATUS],
      expireAtISO: toISO(o.expireAt),
    }));
    const header = Object.keys(rows[0] || { orderId: '', sender: '', amountFormatted: '', status: '', expireAtISO: '' });
    const csv = [header.join(','), ...rows.map(r => header.map(k => `"${String((r as any)[k] ?? '')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'available-orders.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyShareLink = () => {
    if (typeof window === 'undefined') return;
    navigator.clipboard.writeText(window.location.href);
  };

  if (availableOrders.length === 0) {
    return (
      <div className="text-center p-6 min-h-[420px] flex flex-col items-center justify-center">
        <p className="text-gray-600">No available orders at the moment</p>
        <p className="text-sm text-gray-500 mt-2">Check back later for new delivery opportunities</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4 min-h-[420px]">
        <div className="flex justify-end gap-2 mb-2">
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="px-2 py-1 border rounded text-sm">
            <option value="expireSoon">Sort: Expire Soon</option>
            <option value="expireLate">Sort: Expire Late</option>
            <option value="amountDesc">Amount ↓</option>
            <option value="amountAsc">Amount ↑</option>
          </select>
          <button onClick={exportCsv} className="px-3 py-1 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200">Export CSV</button>
          <button onClick={copyShareLink} className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200">Copy Share Link</button>
        </div>
        {sortedAvailable.map((order) => (
        <div key={order.id.toString()} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-3">
            <div>
              <h3 className="font-semibold text-lg">Order #{order.id.toString()}</h3>
              <p className="text-sm text-gray-600">
                From: {order.sender.slice(0, 6)}...{order.sender.slice(-4)}
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-green-600">
                {(() => {
                  const formatted = formatTokenAmount(order.amount, order.token);
                  return `${formatted.amount} ${formatted.symbol}`;
                })()}
              </p>
              <p className="text-sm text-gray-500">
                Expires: {new Date(Number(order.expireAt) * 1000).toLocaleString()}
              </p>
            </div>
          </div>
          
          <div className="mb-3">
            <p className="text-sm text-gray-600">
              <span className="font-medium">Origin:</span> {order.originHash.slice(0, 10)}...
            </p>
            <p className="text-sm text-gray-600">
              <span className="font-medium">Destination:</span> {order.destinationHash.slice(0, 10)}...
            </p>
          </div>
          
          <div className="flex gap-2">
            <a 
              href={`/orders/${order.id.toString()}`}
              className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors text-center"
            >
              View Details
            </a>
            <button
              onClick={() => handleAcceptOrder(order.id)}
              disabled={acceptingOrderId === order.id || isConfirming}
              className="flex-1 bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {(acceptingOrderId === order.id || isConfirming) && (
                <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              )}
              {acceptingOrderId === order.id ? 'Accepting...' : isConfirming ? 'Confirming...' : 'Accept Order'}
            </button>
          </div>
        </div>
      ))}
      </div>
      
      {/* Success Modal */}
      <SuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Order Accepted"
        message={successMessage}
        buttonText="OK"
        onButtonClick={() => {
          // additional actions if needed
        }}
      />
      
      {/* Error Modal */}
      <SuccessModal
        isOpen={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Action Failed"
        message={errorMessage}
        buttonText="OK"
      />
    </>
  );
}



