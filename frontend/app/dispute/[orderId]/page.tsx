'use client';

import { useParams } from 'next/navigation';
import { DisputeForm } from '@/components/DisputeForm';

export default function DisputePage() {
  const params = useParams();
  const orderId = params.orderId as string;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">
            Raise Dispute for Order #{orderId}
          </h1>
          <DisputeForm orderId={BigInt(orderId)} />
        </div>
      </div>
    </div>
  );
}
