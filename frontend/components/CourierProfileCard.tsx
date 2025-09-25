'use client';

import { useEffect, useState } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { CONTRACT_ADDRESSES } from '@/lib/web3';
import { useUserRole } from '@/hooks/useUserRole';

export default function CourierProfileCard() {
  const { isConnected } = useAccount();
  const { profile, refetchProfile } = useUserRole();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.name ?? '');
  const [contact, setContact] = useState(profile?.contactInfo ?? '');
  const { writeContract, data: hash } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  useEffect(() => {
    if (isSuccess && !isConfirming) {
      setEditing(false);
      refetchProfile();
    }
  }, [isSuccess, isConfirming, refetchProfile]);

  const onSave = () => {
    if (!name.trim() || !contact.trim()) return;
    writeContract({
      address: CONTRACT_ADDRESSES.orderManager as `0x${string}`,
      abi: [
        { inputs: [{ name: 'name', type: 'string' }, { name: 'contactInfo', type: 'string' }], name: 'updateCourierProfile', outputs: [], stateMutability: 'nonpayable', type: 'function' },
      ],
      functionName: 'updateCourierProfile',
      args: [name.trim(), contact.trim()],
    });
  };

  if (!isConnected || !profile) return null;



  return (
    <div className="bg-white rounded-lg shadow-md p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold">Courier Profile</h3>
        {!editing && (
          <button onClick={() => { setName(profile.name); setContact(profile.contactInfo); setEditing(true); }} className="text-sm px-3 py-1 rounded bg-gray-100 hover:bg-gray-200">Edit</button>
        )}
      </div>

      {!editing ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-600">Name</p>
              <p className="font-medium">{profile.name || '-'}</p>
            </div>
            <div>
              <p className="text-gray-600">Contact</p>
              <p className="font-medium">{profile.contactInfo || '-'}</p>
            </div>
            <div>
              <p className="text-gray-600">Completed Orders</p>
              <p className="font-medium">{Number(profile.completedOrders)}</p>
            </div>
            <div>
              <p className="text-gray-600">Joined</p>
              <p className="font-medium">{new Date(Number(profile.joinedAt) * 1000).toLocaleDateString()}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="block text-sm text-gray-700 mb-1">Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm text-gray-700 mb-1">Contact Information</label>
            <input value={contact} onChange={(e) => setContact(e.target.value)} className="w-full px-3 py-2 border rounded" />
          </div>
          <div className="flex gap-2">
            <button onClick={onSave} disabled={isConfirming} className="px-3 py-1 rounded bg-blue-600 text-white disabled:opacity-50">
              {isConfirming ? 'Saving...' : 'Save'}
            </button>
            <button onClick={() => setEditing(false)} className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}


