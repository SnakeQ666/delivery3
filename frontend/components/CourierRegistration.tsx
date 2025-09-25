'use client';

import { useState, useEffect } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { useIsMounted } from '@/hooks/useIsMounted';
import { CONTRACT_ADDRESSES } from '@/lib/web3';
import SuccessModal from './SuccessModal';
import { useUserRole } from '@/hooks/useUserRole';

export function CourierRegistration() {
  const { address, isConnected } = useAccount();
  const isMounted = useIsMounted();
  const { role, refetchRole } = useUserRole();
  const [name, setName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { writeContract, data: hash, error: writeError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isConnected || !address) {
      setErrorMessage('Please connect your wallet first');
      setShowErrorModal(true);
      return;
    }

    if (!name.trim() || !contactInfo.trim()) {
      setErrorMessage('Please fill in all fields');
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
              { name: 'name', type: 'string' },
              { name: 'contactInfo', type: 'string' },
            ],
            name: 'registerAsCourier',
            outputs: [],
            stateMutability: 'nonpayable',
            type: 'function',
          },
        ],
        functionName: 'registerAsCourier',
        args: [name.trim(), contactInfo.trim()],
      });
    } catch (error) {
      console.error('Error registering as courier:', error);
      setIsSubmitting(false);
    }
  };

  // Handle success
  useEffect(() => {
    if (isSuccess) {
      refetchRole();
      setIsSubmitting(false);
      setName('');
      setContactInfo('');
    }
  }, [isSuccess, refetchRole]);

  // Handle error
  useEffect(() => {
    if (writeError) {
      setIsSubmitting(false);
    }
  }, [writeError]);

  if (!isMounted) {
    return (
      <div className="text-center p-6 min-h-[220px]" />
    );
  }

  if (!isConnected) {
    return (
      <div className="text-center p-6">
        <p className="text-gray-600">Please connect your wallet to register as a courier</p>
      </div>
    );
  }

  if (role === 2 || role === 3) { // Courier or Both
    return (
      <div className="text-center p-6">
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-green-800 mb-2">Already Registered</h3>
          <p className="text-green-600">You are already registered as a courier!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-xl font-semibold mb-4">Register as Courier</h2>
      <p className="text-gray-600 mb-6">
        Register as a courier to start accepting delivery orders and earn money.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
            Full Name
          </label>
          <input
            type="text"
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Enter your full name"
            required
          />
        </div>

        <div>
          <label htmlFor="contactInfo" className="block text-sm font-medium text-gray-700 mb-1">
            Contact Information
          </label>
          <input
            type="text"
            id="contactInfo"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Phone number, email, or other contact info"
            required
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting || isConfirming}
          className="w-full bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200 flex items-center justify-center gap-2"
        >
          {(isSubmitting || isConfirming) && (
            <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          )}
          {isSubmitting ? 'Registering...' : isConfirming ? 'Confirming...' : 'Register as Courier'}
        </button>
      </form>

      {writeError && (
        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-800 text-sm">Registration failed: {writeError.message}</p>
        </div>
      )}

      {isSuccess && (
        <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md">
          <p className="text-green-800 text-sm">✅ Successfully registered as a courier!</p>
        </div>
      )}
      
      {/* Error Modal */}
      <SuccessModal
        isOpen={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Registration Failed"
        message={errorMessage}
        buttonText="OK"
      />
    </div>
  );
}
