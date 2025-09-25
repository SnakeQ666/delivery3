'use client';

import { useUserRole } from '@/hooks/useUserRole';

export function UserRoleDisplay() {
  const { role, profile, isSender, isCourier, hasRole, getRoleText, getRoleColor } = useUserRole();

  if (!hasRole) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <h3 className="text-lg font-semibold text-gray-700 mb-2">User Role</h3>
        <p className="text-gray-600">No role assigned yet. Create an order or register as a courier to get started.</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <h3 className="text-lg font-semibold text-gray-700 mb-3">Your Role</h3>
      
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-gray-600">Role:</span>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRoleColor(role!)}`}>
            {getRoleText(role!)}
          </span>
        </div>

        {isCourier && profile && (
          <div className="border-t pt-3">
            <h4 className="font-medium text-gray-700 mb-2">Courier Profile</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Name:</span>
                <span className="font-medium">{profile.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Contact:</span>
                <span className="font-medium">{profile.contactInfo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Rating:</span>
                <span className="font-medium">{profile.rating.toString()}/5</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Completed Orders:</span>
                <span className="font-medium">{profile.completedOrders.toString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Status:</span>
                <span className={`font-medium ${profile.isActive ? 'text-green-600' : 'text-red-600'}`}>
                  {profile.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="border-t pt-3">
          <h4 className="font-medium text-gray-700 mb-2">Capabilities</h4>
          <div className="flex flex-wrap gap-2">
            {isSender && (
              <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                Can Create Orders
              </span>
            )}
            {isCourier && (
              <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded">
                Can Accept Orders
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
