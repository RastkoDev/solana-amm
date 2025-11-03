import type { FC } from 'react';
import { Search, RefreshCw } from 'lucide-react';
import { useAllPools } from '../hooks/useAllPools';
import { formatNumber } from '../utils/formatting';
import { KNOWN_TOKENS } from '../config/tokens';

export const PoolsPage: FC = () => {
  const { pools, loading } = useAllPools();

  // Hide pools that have zero tokens on both sides
  const visiblePools = pools.filter((p) => p.reserveA !== 0n || p.reserveB !== 0n);

  const getTokenSymbol = (mintAddress: string) => {
    const token = KNOWN_TOKENS.find(t => t.mint === mintAddress);
    return token?.symbol || 'Unknown';
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2 text-white">Liquidity Pools</h1>
        <p className="text-gray-400">Browse and analyze all available pools</p>
      </div>

      {loading ? (
        <div className="card text-center py-12">
          <RefreshCw className="w-12 h-12 text-blue-500 mx-auto mb-4 animate-spin" />
          <p className="text-gray-400">Loading pools...</p>
        </div>
  ) : visiblePools.length === 0 ? (
        <div className="card text-center py-12">
          <div className="max-w-md mx-auto">
            <Search className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">No Pools Available</h3>
            <p className="text-gray-400">
              Create a new pool by adding liquidity to start trading.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          {visiblePools.map((pool) => {
            const symbolA = getTokenSymbol(pool.tokenAMint.toString());
            const symbolB = getTokenSymbol(pool.tokenBMint.toString());
            return (
            <div key={pool.address.toString()} className="card">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <div className="flex -space-x-2">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center text-sm font-bold border-2 border-gray-900">
                        {symbolA}
                      </div>
                      <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-500 to-pink-600 flex items-center justify-center text-sm font-bold border-2 border-gray-900">
                        {symbolB}
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-lg text-white">
                        {symbolA} / {symbolB}
                      </p>
                      <p className="text-xs text-gray-400">0.3% fee</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Token A Mint</p>
                      <p className="text-sm font-mono truncate text-white">{pool.tokenAMint.toString().slice(0, 8)}...</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Token B Mint</p>
                      <p className="text-sm font-mono truncate text-white">{pool.tokenBMint.toString().slice(0, 8)}...</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Pool Address</p>
                      <p className="text-sm font-mono truncate text-white">{pool.address.toString().slice(0, 8)}...</p>
                    </div>
                  </div>
                </div>
                <div className="ml-6 text-right">
                  <div className="mb-4">
                    <p className="text-xs text-gray-400 mb-1">Reserve {symbolA}</p>
                    <p className="text-lg font-bold text-white">{formatNumber(Number(pool.reserveA) / 1e9, 2)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Reserve {symbolB}</p>
                    <p className="text-lg font-bold text-white">{formatNumber(Number(pool.reserveB) / 1e9, 2)}</p>
                  </div>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
