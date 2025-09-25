import { NextRequest, NextResponse } from 'next/server';
import { createPublicClient, http } from 'viem';
import { hardhat } from 'viem/chains';

const publicClient = createPublicClient({
  chain: hardhat,
  transport: http('http://127.0.0.1:8545'),
});

export async function POST(request: NextRequest) {
  try {
    const { address, abi, functionName, args } = await request.json();

    const result = await publicClient.readContract({
      address: address as `0x${string}`,
      abi,
      functionName,
      args,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Contract call error:', error);
    return NextResponse.json(
      { error: 'Failed to call contract' },
      { status: 500 }
    );
  }
}
