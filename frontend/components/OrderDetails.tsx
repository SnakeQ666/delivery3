'use client';

import { useState, useEffect } from 'react';
import { usePublicClient } from 'wagmi';
import { useIsMounted } from '@/hooks/useIsMounted';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { CONTRACT_ADDRESSES, ORDER_STATUS } from '@/lib/web3';
import { formatTokenAmount, getTokenSymbol } from '@/lib/tokenUtils';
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
  tip: bigint;
}

interface OrderDetailsProps {
  orderId: bigint;
}

export function OrderDetails({ orderId }: OrderDetailsProps) {
  const { address, isConnected, status } = useAccount();
  const publicClient = usePublicClient();
  const isMounted = useIsMounted();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [timeline, setTimeline] = useState<Array<{ name: string; actor?: string; timestamp: number }>>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  const { writeContract, data: hash, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({
    hash,
  });

  // Get order details
  const { data: orderData, refetch: refetchOrder } = useReadContract({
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
              { name: 'tip', type: 'uint256' },
            ],
          },
        ],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'getOrder',
    args: [orderId],
  });

  // Check expiration state
  const { data: expired, refetch: refetchExpired } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [{ name: 'orderId', type: 'uint256' }],
        name: 'isExpired',
        outputs: [{ name: '', type: 'bool' }],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'isExpired',
    args: [orderId],
  });

  // Read platform fee bps
  const { data: feeBps } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      { inputs: [], name: 'platformFeeBps', outputs: [{ name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
    ],
    functionName: 'platformFeeBps',
  });

  // Update order data when contract data changes
  useEffect(() => {
    if (orderData) {
      setOrder(orderData as Order);
      setLoading(false);
    }
  }, [orderData]);

  // Handle transaction success
  useEffect(() => {
    if (isSuccess && actionLoading) {
      setActionLoading(null);
      refetchOrder(); // Refresh order data
      refetchExpired();
      
      // Set success message based on action
      let message = '';
      switch (actionLoading) {
        case 'picked':
          message = 'Order has been marked as picked up!';
          break;
        case 'delivered':
          message = 'Order has been marked as delivered!';
          break;
        case 'completed':
          message = 'Order has been completed!';
          break;
        default:
          message = 'Action completed successfully!';
      }
      
      setSuccessMessage(message);
      setShowSuccessModal(true);
    }
  }, [isSuccess, actionLoading, refetchOrder]);
  

  // Handle transaction error
  useEffect(() => {
    if (writeError) {
      setActionLoading(null);
      setErrorMessage(`Transaction failed: ${writeError.message}`);
      setShowErrorModal(true);
    }
  }, [writeError]);

  // Fetch audit trail (events)
  useEffect(() => {
    const fetchTimeline = async () => {
      if (!publicClient) return;
      try {
        setTimelineLoading(true);
        const address = CONTRACT_ADDRESSES.orderManager as `0x${string}`;
        const abiItems = [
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
          { type: 'event', name: 'OrderDisputed', inputs: [
            { indexed: true, name: 'orderId', type: 'uint256' },
            { indexed: true, name: 'initiator', type: 'address' },
            { indexed: false, name: 'timestamp', type: 'uint256' },
          ] },
        ] as any[];

        const allLogs = await Promise.all(
          abiItems.map((eventItem: any) =>
            publicClient.getLogs({ address, event: eventItem, fromBlock: 0n, args: { orderId } as any })
          )
        );
        const flat = allLogs.flat();

        const uniqBlocks = Array.from(new Set(flat.map((l: any) => l.blockHash))).filter(Boolean) as `0x${string}`[];
        const blocks = await Promise.all(uniqBlocks.map((bh) => publicClient.getBlock({ blockHash: bh })));
        const hashToTs = new Map<string, number>(blocks.map((b) => [b.hash, Number(b.timestamp) * 1000]));

        const items = flat.map((log: any) => {
          const ts = hashToTs.get(log.blockHash) || Date.now();
          const name = log.eventName as string;
          const a = (log.args.courier || log.args.sender || log.args.initiator) as string | undefined;
          return { name, actor: a, timestamp: ts };
        }).sort((a, b) => a.timestamp - b.timestamp);

        setTimeline(items);
      } catch (e) {
        console.error('Failed to fetch timeline', e);
      } finally {
        setTimelineLoading(false);
      }
    };

    fetchTimeline();
  }, [publicClient, orderId, hash]);

  // Action handlers
  const handleMarkPicked = async () => {
    if (!isConnected || !address) return;
    
    setActionLoading('picked');
    try {
      writeContract({
        address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
        abi: [
          {
            inputs: [{ name: 'orderId', type: 'uint256' }],
            name: 'markPicked',
            outputs: [],
            stateMutability: 'nonpayable',
            type: 'function',
          },
        ],
        functionName: 'markPicked',
        args: [orderId],
      });
    } catch (error) {
      console.error('Error marking picked:', error);
      setActionLoading(null);
    }
  };

  const handleMarkDelivered = async () => {
    if (!isConnected || !address) return;
    
    setActionLoading('delivered');
    try {
      writeContract({
        address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
        abi: [
          {
            inputs: [{ name: 'orderId', type: 'uint256' }],
            name: 'markDelivered',
            outputs: [],
            stateMutability: 'nonpayable',
            type: 'function',
          },
        ],
        functionName: 'markDelivered',
        args: [orderId],
      });
    } catch (error) {
      console.error('Error marking delivered:', error);
      setActionLoading(null);
    }
  };

  const handleCompleteOrder = async () => {
    if (!isConnected || !address) return;
    
    setActionLoading('completed');
    try {
      writeContract({
        address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
        abi: [
          {
            inputs: [{ name: 'orderId', type: 'uint256' }],
            name: 'completeOrder',
            outputs: [],
            stateMutability: 'nonpayable',
            type: 'function',
          },
        ],
        functionName: 'completeOrder',
        args: [orderId],
      });
    } catch (error) {
      console.error('Error completing order:', error);
      setActionLoading(null);
    }
  };

  const handleRaiseDispute = () => {
    if (!isConnected || !address) return;
    // Navigate to dispute page
    window.location.href = `/dispute/${orderId}`;
  };

  const handleCancelOrder = async () => {
    if (!isConnected || !address) return;
    setActionLoading('cancel');
    try {
      writeContract({
        address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
        abi: [
          { inputs: [{ name: 'orderId', type: 'uint256' }], name: 'cancelOrder', outputs: [], stateMutability: 'nonpayable', type: 'function' },
        ],
        functionName: 'cancelOrder',
        args: [orderId],
      });
    } catch (error) {
      console.error('Error canceling order:', error);
      setActionLoading(null);
    }
  };

  const handleRefundExpired = async () => {
    if (!isConnected || !address) return;
    setActionLoading('refund');
    try {
      writeContract({
        address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
        abi: [
          { inputs: [{ name: 'orderId', type: 'uint256' }], name: 'refundExpired', outputs: [], stateMutability: 'nonpayable', type: 'function' },
        ],
        functionName: 'refundExpired',
        args: [orderId],
      });
    } catch (error) {
      console.error('Error refunding expired order:', error);
      setActionLoading(null);
    }
  };

  const getStatusColor = (status: number) => {
    switch (status) {
      case 0: return 'bg-gray-100 text-gray-800'; // Created
      case 1: return 'bg-blue-100 text-blue-800'; // Accepted
      case 2: return 'bg-yellow-100 text-yellow-800'; // InTransit
      case 3: return 'bg-orange-100 text-orange-800'; // Delivered
      case 4: return 'bg-green-100 text-green-800'; // Completed
      case 5: return 'bg-red-100 text-red-800'; // Refunded
      case 6: return 'bg-purple-100 text-purple-800'; // Disputed
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: number) => {
    return ORDER_STATUS[status as keyof typeof ORDER_STATUS] || 'Unknown';
  };

  const canMarkPicked = order && order.status === 1 && order.courier === address;
  const canMarkDelivered = order && order.status === 2 && order.courier === address;
  const canCompleteOrder = order && order.status === 3 && order.sender === address;
  const canCancelOrder = order && order.status === 0 && order.sender === address;
  const canRefundExpired = order && (order.status === 0 || order.status === 1) && expired === true;
  const canRaiseDispute = order && 
    order.status !== 4 && 
    order.status !== 5 && 
    order.status !== 6 && // not already disputed
    (order.sender === address || order.courier === address); // only participants

  if (!isMounted || status === 'connecting' || status === 'reconnecting') {
    return (
      <div className="text-center p-8 min-h-[420px] flex flex-col items-center justify-center" />
    );
  }

  if (loading) {
    return (
      <div className="text-center p-8 min-h-[420px] flex flex-col items-center justify-center">
        <div className="animate-spin h-8 w-8 border-b-2 border-blue-600 rounded-full mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading order details...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="text-center p-8 min-h-[420px] flex items-center justify-center">
        <p className="text-gray-600">Order not found</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6 min-h-[420px]">
      {/* Order Status Card */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Order Status</h2>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(order.status)}`}>
            {getStatusText(order.status)}
          </span>
        </div>
        
        {/* Status Progress */}
        <div className="flex items-center space-x-4 mb-4">
          {[0, 1, 2, 3, 4].map((status, index) => (
            <div key={status} className="flex items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                order.status >= status 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-200 text-gray-500'
              }`}>
                {index + 1}
              </div>
              {index < 4 && (
                <div className={`w-12 h-1 mx-2 ${
                  order.status > status ? 'bg-blue-600' : 'bg-gray-200'
                }`} />
              )}
            </div>
          ))}
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <span className="text-gray-500">Created:</span>
            <p className="font-medium">{new Date(Number(order.createdAt) * 1000).toLocaleString()}</p>
          </div>
          <div>
            <span className="text-gray-500">Updated:</span>
            <p className="font-medium">{new Date(Number(order.updatedAt) * 1000).toLocaleString()}</p>
          </div>
          <div>
            <span className="text-gray-500">Expires:</span>
            <p className="font-medium">{new Date(Number(order.expireAt) * 1000).toLocaleString()}</p>
          </div>
          <div>
            <span className="text-gray-500">Amount:</span>
            <p className="font-medium">{(() => {
              const formatted = formatTokenAmount(order.amount, order.token);
              return `${formatted.amount} ${formatted.symbol}`;
            })()}</p>
          </div>
          <div className="md:col-span-4 grid grid-cols-1 md:grid-cols-4 gap-4 mt-2">
            <div>
              <span className="text-gray-500">Tip:</span>
              <p className="font-medium">{(() => {
                // Tip is always in ETH
                const formatted = formatTokenAmount(order.tip, '0x0000000000000000000000000000000000000000');
                return `${formatted.amount} ${formatted.symbol}`;
              })()}</p>
            </div>
            <div>
              <span className="text-gray-500">Platform Fee:</span>
              <p className="font-medium">{feeBps ? `${Number(feeBps) / 100}%` : '—'}</p>
            </div>
            <div>
              <span className="text-gray-500">Courier Receive:</span>
              <p className="font-medium">
                {(() => {
                  const bps = feeBps ? Number(feeBps) : 0;
                  const fee = (Number(order.amount) * bps) / 10000;
                  const receive = Number(order.amount) - fee + Number(order.tip);
                  
                  // Format based on token type
                  if (order.token === '0x0000000000000000000000000000000000000000') {
                    return `${(receive / 1e18).toFixed(6)} ETH`;
                  } else {
                    // USDC
                    return `${(receive / 1e6).toFixed(6)} USDC`;
                  }
                })()}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Order Details Card */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold mb-4">Order Details</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-medium text-gray-700 mb-2">Sender</h3>
            <p className="text-sm font-mono bg-gray-100 p-2 rounded">
              {order.sender}
            </p>
          </div>
          <div>
            <h3 className="font-medium text-gray-700 mb-2">Courier</h3>
            <p className="text-sm font-mono bg-gray-100 p-2 rounded">
              {order.courier === '0x0000000000000000000000000000000000000000' ? 'Not assigned' : order.courier}
            </p>
          </div>
          <div>
            <h3 className="font-medium text-gray-700 mb-2">Origin Hash</h3>
            <p className="text-sm font-mono bg-gray-100 p-2 rounded break-all">
              {order.originHash}
            </p>
          </div>
          <div>
            <h3 className="font-medium text-gray-700 mb-2">Destination Hash</h3>
            <p className="text-sm font-mono bg-gray-100 p-2 rounded break-all">
              {order.destinationHash}
            </p>
          </div>
        </div>
      </div>

      {/* Audit Trail */}
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold mb-4">Audit Trail</h2>
        {timelineLoading ? (
          <p className="text-gray-600">Loading timeline...</p>
        ) : timeline.length === 0 ? (
          <p className="text-gray-500">No events found for this order.</p>
        ) : (
          <ul className="space-y-3">
            {timeline.map((e, idx) => (
              <li key={idx} className="flex items-center justify-between border-b pb-2">
                <div className="flex items-center gap-3">
                  <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-xs">{e.name}</span>
                  {e.actor && (
                    <span className="text-sm text-gray-700">{e.actor}</span>
                  )}
                </div>
                <span className="text-sm text-gray-500">{new Date(e.timestamp).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Action Buttons */}
      {isConnected && address && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Actions</h2>
          <div className="flex flex-wrap gap-4">
            {canCancelOrder && (
              <button
                onClick={handleCancelOrder}
                disabled={actionLoading === 'cancel' || isConfirming}
                className="bg-red-600 text-white py-2 px-4 rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
              >
                {(actionLoading === 'cancel' || isConfirming) && (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {actionLoading === 'cancel' ? 'Canceling...' : isConfirming ? 'Confirming...' : 'Cancel Order'}
              </button>
            )}

            {canMarkPicked && (
              <button
                onClick={handleMarkPicked}
                disabled={actionLoading === 'picked' || isConfirming}
                className="bg-yellow-600 text-white py-2 px-4 rounded-md hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
              >
                {(actionLoading === 'picked' || isConfirming) && (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {actionLoading === 'picked' ? 'Marking...' : isConfirming ? 'Confirming...' : 'Mark as Picked Up'}
              </button>
            )}
            
            {canMarkDelivered && (
              <button
                onClick={handleMarkDelivered}
                disabled={actionLoading === 'delivered' || isConfirming}
                className="bg-orange-600 text-white py-2 px-4 rounded-md hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
              >
                {(actionLoading === 'delivered' || isConfirming) && (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {actionLoading === 'delivered' ? 'Marking...' : isConfirming ? 'Confirming...' : 'Mark as Delivered'}
              </button>
            )}
            
            {canCompleteOrder && (
              <button
                onClick={handleCompleteOrder}
                disabled={actionLoading === 'completed' || isConfirming}
                className="bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
              >
                {(actionLoading === 'completed' || isConfirming) && (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {actionLoading === 'completed' ? 'Completing...' : isConfirming ? 'Confirming...' : 'Complete Order'}
              </button>
            )}

            {canRefundExpired && (
              <button
                onClick={handleRefundExpired}
                disabled={actionLoading === 'refund' || isConfirming}
                className="bg-gray-600 text-white py-2 px-4 rounded-md hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
              >
                {(actionLoading === 'refund' || isConfirming) && (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {actionLoading === 'refund' ? 'Refunding...' : isConfirming ? 'Confirming...' : 'Refund (Expired)'}
              </button>
            )}

            {canRaiseDispute && (
              <button
                onClick={handleRaiseDispute}
                className="bg-red-500 text-white py-2 px-4 rounded-md hover:bg-red-600 transition-colors flex items-center gap-2"
              >
                Raise Dispute
              </button>
            )}
            
            {!canCancelOrder && !canMarkPicked && !canMarkDelivered && !canCompleteOrder && !canRefundExpired && (
              <p className="text-gray-500">No actions available for this order</p>
            )}
          </div>
        </div>
      )}

      {/* Transaction Status */}
      {hash && (
        <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
          <p className="text-blue-800 text-sm">
            Transaction submitted! Hash: {hash.slice(0, 10)}...
          </p>
        </div>
      )}
      </div>
      
      {/* Success Modal */}
      <SuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Success"
        message={successMessage}
        buttonText="OK"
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
