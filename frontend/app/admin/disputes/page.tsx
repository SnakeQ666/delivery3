'use client';

import { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, usePublicClient } from 'wagmi';
import { CONTRACT_ADDRESSES } from '@/lib/web3';
import { formatTokenAmount } from '@/lib/tokenUtils';
import { getIPFSURL, getFilePreview } from '@/lib/ipfs';
import SuccessModal from '@/components/SuccessModal';

interface DisputeDetails {
  description: string;
  evidenceHashes: readonly string[];
  createdAt: bigint;
  initiator: string;
  resolved: boolean;
  resolution: number;
  adminReason: string;
  resolvedAt: bigint;
}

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

export default function AdminDisputesPage() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const [disputes, setDisputes] = useState<{ orderId: bigint; order: Order; dispute: DisputeDetails }[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDispute, setSelectedDispute] = useState<{ orderId: bigint; order: Order; dispute: DisputeDetails } | null>(null);
  const [resolution, setResolution] = useState<number>(1);
  const [adminReason, setAdminReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const { writeContract, data: hash, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  // Check if user is admin (contract owner)
  const { data: owner } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [],
        name: 'owner',
        outputs: [{ name: '', type: 'address' }],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'owner',
  });

  const isAdmin = owner && address && owner.toLowerCase() === address.toLowerCase();

  // Get pending disputes (try new function first, fallback to old)
  const { data: pendingDisputes, refetch: refetchDisputes } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [],
        name: 'getPendingDisputes',
        outputs: [{ name: '', type: 'uint256[]' }],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'getPendingDisputes',
  });

  // Fallback: get all disputed orders if getPendingDisputes doesn't exist
  const { data: allDisputedOrders } = useReadContract({
    address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
    abi: [
      {
        inputs: [],
        name: 'getDisputedOrders',
        outputs: [{ name: '', type: 'uint256[]' }],
        stateMutability: 'view',
        type: 'function',
      },
    ],
    functionName: 'getDisputedOrders',
  });

  // Load dispute details
  useEffect(() => {
    const loadDisputes = async () => {
      // Use pendingDisputes if available, otherwise fallback to allDisputedOrders
      const disputeOrderIds = pendingDisputes || allDisputedOrders || [];
      
      if (disputeOrderIds.length === 0) {
        setLoading(false);
        return;
      }

      try {
        const disputeData = await Promise.all(
          disputeOrderIds.map(async (orderId) => {
            try {
              // Get order details using direct contract call
              const order = await publicClient?.readContract({
                address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
                abi: [
                  {
                    inputs: [{ name: 'orderId', type: 'uint256' }],
                    name: 'getOrder',
                    outputs: [
                      {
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
                        name: '',
                        type: 'tuple',
                      },
                    ],
                    stateMutability: 'view',
                    type: 'function',
                  },
                ],
                functionName: 'getOrder',
                args: [orderId],
              });

              // Get dispute details
              const dispute = await publicClient?.readContract({
                address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
                abi: [
                  {
                    inputs: [{ name: 'orderId', type: 'uint256' }],
                    name: 'getDisputeDetails',
                    outputs: [
                      {
                        components: [
                          { name: 'description', type: 'string' },
                          { name: 'evidenceHashes', type: 'string[]' },
                          { name: 'createdAt', type: 'uint256' },
                          { name: 'initiator', type: 'address' },
                          { name: 'resolved', type: 'bool' },
                          { name: 'resolution', type: 'uint8' },
                          { name: 'adminReason', type: 'string' },
                          { name: 'resolvedAt', type: 'uint256' },
                        ],
                        name: '',
                        type: 'tuple',
                      },
                    ],
                    stateMutability: 'view',
                    type: 'function',
                  },
                ],
                functionName: 'getDisputeDetails',
                args: [orderId],
              });

              return { orderId, order, dispute };
            } catch (error) {
              console.error(`Error loading dispute for order ${orderId}:`, error);
              return null;
            }
          })
        );

        // Filter out null results
        const validDisputes = disputeData.filter(dispute => dispute !== null) as { orderId: bigint; order: Order; dispute: DisputeDetails }[];
        setDisputes(validDisputes);
      } catch (error) {
        console.error('Error loading disputes:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDisputes();
  }, [pendingDisputes, allDisputedOrders, publicClient]);

  // Handle dispute resolution
  const handleResolveDispute = async () => {
    if (!selectedDispute || !adminReason.trim()) {
      setErrorMessage('Please select a dispute and provide a reason');
      setShowErrorModal(true);
      return;
    }

    setIsSubmitting(true);

    try {
      writeContract({
        address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
        abi: [
          {
            inputs: [
              { name: 'orderId', type: 'uint256' },
              { name: 'resolution', type: 'uint8' },
              { name: 'reason', type: 'string' },
            ],
            name: 'resolveDispute',
            outputs: [],
            stateMutability: 'nonpayable',
            type: 'function',
          },
        ],
        functionName: 'resolveDispute',
        args: [selectedDispute.orderId, resolution, adminReason],
      });
    } catch (error) {
      console.error('Error resolving dispute:', error);
      setErrorMessage('Failed to resolve dispute. Please try again.');
      setShowErrorModal(true);
      setIsSubmitting(false);
    }
  };

  // Handle transaction success
  useEffect(() => {
    if (isSuccess) {
      setSuccessMessage('Dispute resolved successfully!');
      setShowSuccessModal(true);
      setIsSubmitting(false);
      setSelectedDispute(null);
      setAdminReason('');
      
      // Refresh disputes list
      refetchDisputes();
      
      // Force page refresh after a short delay to ensure UI updates
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    }
  }, [isSuccess, refetchDisputes]);

  // Handle transaction errors
  useEffect(() => {
    if (writeError) {
      setErrorMessage(`Transaction failed: ${writeError.message}`);
      setShowErrorModal(true);
      setIsSubmitting(false);
    }
  }, [writeError]);

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Admin Panel</h1>
          <p className="text-gray-600">Please connect your wallet to access the admin panel</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
          <p className="text-gray-600">Only the contract owner can access this admin panel</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Dispute Management</h1>
          <p className="text-gray-600 mt-2">Review and resolve pending disputes</p>
          
        </div>

        {disputes.length === 0 ? (
          <div className="bg-white rounded-lg shadow-md p-8 text-center">
            <p className="text-gray-500">No pending disputes</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Disputes List */}
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">Pending Disputes</h2>
              {disputes.map((dispute) => (
                <div
                  key={dispute.orderId.toString()}
                  className={`bg-white rounded-lg shadow-md p-4 cursor-pointer transition-colors ${
                    selectedDispute?.orderId === dispute.orderId
                      ? 'ring-2 ring-blue-500 bg-blue-50'
                      : 'hover:bg-gray-50'
                  }`}
                  onClick={() => setSelectedDispute(dispute)}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-gray-900">
                        Order #{dispute.order.id.toString()}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {(() => {
                          const formatted = formatTokenAmount(dispute.order.amount, dispute.order.token);
                          return `${formatted.amount} ${formatted.symbol}`;
                        })()}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Initiated by: {dispute.dispute.initiator.slice(0, 6)}...{dispute.dispute.initiator.slice(-4)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                        Pending
                      </span>
                      <p className="text-xs text-gray-500 mt-1">
                        {new Date(Number(dispute.dispute.createdAt) * 1000).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 mt-2 line-clamp-2">
                    {dispute.dispute.description}
                  </p>
                </div>
              ))}
            </div>

            {/* Resolution Panel */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Resolution Panel</h2>
              
              {selectedDispute ? (
                <div className="space-y-6">
                  {/* Order Details */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h3 className="font-medium text-gray-900 mb-3">Order Details</h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Order ID:</span>
                        <p className="font-medium">#{selectedDispute.order.id.toString()}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Amount:</span>
                        <p className="font-medium">
                          {(() => {
                            const formatted = formatTokenAmount(selectedDispute.order.amount, selectedDispute.order.token);
                            return `${formatted.amount} ${formatted.symbol}`;
                          })()}
                        </p>
                      </div>
                      <div>
                        <span className="text-gray-600">Sender:</span>
                        <p className="font-medium text-xs">
                          {selectedDispute.order.sender.slice(0, 6)}...{selectedDispute.order.sender.slice(-4)}
                        </p>
                      </div>
                      <div>
                        <span className="text-gray-600">Courier:</span>
                        <p className="font-medium text-xs">
                          {selectedDispute.order.courier.slice(0, 6)}...{selectedDispute.order.courier.slice(-4)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Dispute Details */}
                  <div>
                    <h3 className="font-medium text-gray-900 mb-2">Dispute Description</h3>
                    <p className="text-sm text-gray-700 bg-gray-50 rounded p-3">
                      {selectedDispute.dispute.description}
                    </p>
                  </div>

                  {/* Evidence */}
                  {selectedDispute.dispute.evidenceHashes.length > 0 && (
                    <div>
                      <h3 className="font-medium text-gray-900 mb-2">Evidence</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {selectedDispute.dispute.evidenceHashes.map((hash, index) => {
                          // 同步生成预览URL
                          const url = `https://${process.env.NEXT_PUBLIC_PINATA_GATEWAY || 'gateway.pinata.cloud'}/ipfs/${hash}`;
                          const extension = `evidence-${index + 1}`.split('.').pop()?.toLowerCase();
                          const preview = {
                            type: ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension || '') ? 'image' : 
                                  ['pdf'].includes(extension || '') ? 'pdf' : 'file',
                            url
                          };
                          
                          return (
                            <div key={index} className="border border-gray-200 rounded-lg p-3">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-medium text-gray-700">
                                  Evidence {index + 1}
                                </span>
                                <a 
                                  href={url} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-blue-600 hover:text-blue-800 text-sm underline"
                                >
                                  View Full Size
                                </a>
                              </div>
                              
                              {preview.type === 'image' && (
                                <div className="mb-2">
                                  <img 
                                    src={preview.url} 
                                    alt={`Evidence ${index + 1}`}
                                    className="w-full h-32 object-cover rounded border"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).style.display = 'none';
                                    }}
                                  />
                                </div>
                              )}
                              
                              {preview.type === 'pdf' && (
                                <div className="mb-2 p-2 bg-red-50 rounded border">
                                  <div className="flex items-center text-red-600">
                                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                                    </svg>
                                    PDF Document
                                  </div>
                                </div>
                              )}
                              
                              {preview.type === 'file' && (
                                <div className="mb-2 p-2 bg-gray-50 rounded border">
                                  <div className="flex items-center text-gray-600">
                                    <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                                    </svg>
                                    File Attachment
                                  </div>
                                </div>
                              )}
                              
                              <p className="text-xs text-gray-500 break-all">
                                Hash: {hash}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Resolution Form */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Resolution
                      </label>
                      <select
                        value={resolution}
                        onChange={(e) => setResolution(Number(e.target.value))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value={1}>Favor Sender (Full Refund)</option>
                        <option value={2}>Favor Courier (Complete Order)</option>
                        <option value={3}>Partial Refund (50/50)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Admin Reason *
                      </label>
                      <textarea
                        value={adminReason}
                        onChange={(e) => setAdminReason(e.target.value)}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Explain your decision..."
                      />
                    </div>

                    <button
                      onClick={handleResolveDispute}
                      disabled={isSubmitting || isConfirming || !adminReason.trim()}
                      className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                    >
                      {(isSubmitting || isConfirming) && (
                        <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      )}
                      {isSubmitting ? 'Resolving...' : isConfirming ? 'Confirming...' : 'Resolve Dispute'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-500">Select a dispute to review</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Success Modal */}
        <SuccessModal
          isOpen={showSuccessModal}
          onClose={() => setShowSuccessModal(false)}
          title="Dispute Resolved"
          message={successMessage}
          buttonText="OK"
        />

        {/* Error Modal */}
        <SuccessModal
          isOpen={showErrorModal}
          onClose={() => setShowErrorModal(false)}
          title="Error"
          message={errorMessage}
          buttonText="OK"
          type="error"
        />
      </div>
    </div>
  );
}
