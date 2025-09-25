'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi';
import { CONTRACT_ADDRESSES } from '@/lib/web3';
import { formatTokenAmount } from '@/lib/tokenUtils';
import { uploadMultipleFiles, validateFile } from '@/lib/ipfs';
import SuccessModal from './SuccessModal';

const disputeSchema = z.object({
  description: z.string().min(10, 'Description must be at least 10 characters'),
  evidenceFiles: z.array(z.instanceof(File)).optional(),
});

type DisputeFormData = z.infer<typeof disputeSchema>;

interface DisputeFormProps {
  orderId: bigint;
}

export function DisputeForm({ orderId }: DisputeFormProps) {
  const { address, isConnected } = useAccount();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [evidenceHashes, setEvidenceHashes] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<DisputeFormData>({
    resolver: zodResolver(disputeSchema),
  });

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

  // Load order data
  useEffect(() => {
    if (orderData) {
      setOrder(orderData);
      setLoading(false);
    }
  }, [orderData]);

  // Handle file uploads
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Validate files
    try {
      files.forEach(file => validateFile(file));
      setValue('evidenceFiles', files);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Invalid file');
      setShowErrorModal(true);
    }
  };

  const onSubmit = async (data: DisputeFormData) => {
    if (!isConnected || !address) {
      setErrorMessage('Please connect your wallet first');
      setShowErrorModal(true);
      return;
    }

    if (!order) {
      setErrorMessage('Order not found');
      setShowErrorModal(true);
      return;
    }

    // Check if user is authorized to dispute this order
    if (address !== order.sender && address !== order.courier) {
      setErrorMessage('You are not authorized to dispute this order');
      setShowErrorModal(true);
      return;
    }

    setIsSubmitting(true);

    try {
      // Upload evidence files to IPFS
      let evidenceHashes: string[] = [];
      if (data.evidenceFiles && data.evidenceFiles.length > 0) {
        setIsUploading(true);
        setUploadProgress(0);
        
        evidenceHashes = await uploadMultipleFiles(
          data.evidenceFiles,
          (completed, total) => {
            setUploadProgress((completed / total) * 100);
          }
        );
        
        setEvidenceHashes(evidenceHashes);
        setIsUploading(false);
      }

      // Call raiseDispute function
      writeContract({
        address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
        abi: [
          {
            inputs: [
              { name: 'orderId', type: 'uint256' },
              { name: 'description', type: 'string' },
              { name: 'evidenceHashes', type: 'string[]' },
            ],
            name: 'raiseDispute',
            outputs: [],
            stateMutability: 'nonpayable',
            type: 'function',
          },
        ],
        functionName: 'raiseDispute',
        args: [orderId, data.description, evidenceHashes],
      });
    } catch (error) {
      console.error('Error raising dispute:', error);
      setErrorMessage('Failed to raise dispute. Please try again.');
      setShowErrorModal(true);
      setIsSubmitting(false);
      setIsUploading(false);
    }
  };

  // Handle transaction success
  useEffect(() => {
    if (isSuccess) {
      setSuccessMessage('Dispute raised successfully! Admin will review your case.');
      setShowSuccessModal(true);
      setIsSubmitting(false);
      
      // Redirect to orders page after a short delay
      setTimeout(() => {
        window.location.href = '/orders';
      }, 2000);
    }
  }, [isSuccess]);

  // Handle transaction errors
  useEffect(() => {
    if (writeError) {
      setErrorMessage(`Transaction failed: ${writeError.message}`);
      setShowErrorModal(true);
      setIsSubmitting(false);
    }
  }, [writeError]);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="text-center py-8">
        <p className="text-red-600">Order not found</p>
      </div>
    );
  }

  if (order.status !== 1 && order.status !== 2 && order.status !== 3) {
    return (
      <div className="text-center py-8">
        <p className="text-red-600">This order cannot be disputed in its current status</p>
        <p className="text-gray-600 mt-2">Only Accepted, In Transit, or Delivered orders can be disputed</p>
        <div className="mt-4">
          <a 
            href="/orders" 
            className="inline-block bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition-colors"
          >
            Back to My Orders
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Order Summary */}
      <div className="bg-gray-50 rounded-lg p-4">
        <h3 className="text-lg font-medium text-gray-900 mb-3">Order Summary</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-600">Order ID:</span>
            <p className="font-medium">#{order.id.toString()}</p>
          </div>
          <div>
            <span className="text-gray-600">Amount:</span>
            <p className="font-medium">
              {(() => {
                const formatted = formatTokenAmount(order.amount, order.token);
                return `${formatted.amount} ${formatted.symbol}`;
              })()}
            </p>
          </div>
          <div>
            <span className="text-gray-600">Status:</span>
            <p className="font-medium">
              {order.status === 1 ? 'Accepted' : 
               order.status === 2 ? 'In Transit' : 
               order.status === 3 ? 'Delivered' : 'Unknown'}
            </p>
          </div>
          <div>
            <span className="text-gray-600">Created:</span>
            <p className="font-medium">
              {new Date(Number(order.createdAt) * 1000).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Dispute Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Dispute Description *
          </label>
          <textarea
            {...register('description')}
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Please describe the issue with this order in detail..."
          />
          {errors.description && (
            <p className="text-red-500 text-sm mt-1">{errors.description.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Evidence (Images/Documents)
          </label>
          <input
            type="file"
            multiple
            accept="image/*,.pdf,.doc,.docx,.txt"
            onChange={handleFileChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            disabled={isUploading}
          />
          <p className="text-xs text-gray-500 mt-1">
            Upload photos, documents, or other evidence to support your dispute (max 10MB per file)
          </p>
          
          {/* Upload Progress */}
          {isUploading && (
            <div className="mt-2">
              <div className="flex justify-between text-sm text-gray-600 mb-1">
                <span>Uploading files...</span>
                <span>{Math.round(uploadProgress)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
            </div>
          )}
        </div>

        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">
                Important Information
              </h3>
              <div className="mt-2 text-sm text-yellow-700">
                <ul className="list-disc pl-5 space-y-1">
                  <li>Disputes are reviewed by administrators within 48 hours</li>
                  <li>Provide clear evidence to support your case</li>
                  <li>False disputes may result in account restrictions</li>
                  <li>Funds are frozen during the dispute process</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || isConfirming || isUploading}
          className="w-full bg-red-600 text-white py-3 px-4 rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center gap-2"
        >
          {(isSubmitting || isConfirming || isUploading) && (
            <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          )}
          {isUploading ? 'Uploading Files...' : isSubmitting ? 'Raising Dispute...' : isConfirming ? 'Confirming Transaction...' : 'Raise Dispute'}
        </button>
      </form>

      {/* Success Modal */}
      <SuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Dispute Raised Successfully"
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
      />
    </div>
  );
}
