'use client';

export default function Loading() {
  return (
    <div className="p-6">
      <div className="max-w-5xl mx-auto">
        <div className="h-8 w-56 bg-gray-200 rounded mb-6 animate-pulse" />
        <div className="grid gap-4 md:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="border border-gray-200 rounded-lg p-4">
              <div className="flex justify-between items-start mb-3">
                <div className="w-40 h-5 bg-gray-200 rounded animate-pulse" />
                <div className="w-24 h-5 bg-gray-200 rounded animate-pulse" />
              </div>
              <div className="space-y-2 mb-3">
                <div className="w-full h-4 bg-gray-200 rounded animate-pulse" />
                <div className="w-3/4 h-4 bg-gray-200 rounded animate-pulse" />
              </div>
              <div className="flex gap-2">
                <div className="flex-1 h-9 bg-gray-200 rounded animate-pulse" />
                <div className="flex-1 h-9 bg-gray-200 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


