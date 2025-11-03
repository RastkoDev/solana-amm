import { FC, useState } from 'react';
import { Plus, Minus, AlertCircle, CheckCircle, RefreshCw } from 'lucide-react';
import { useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { usePool } from '../hooks/usePool';
import { useLiquidity } from '../hooks/useLiquidity';
import { useTokenBalance } from '../hooks/useTokenBalance';
import { useLPBalance } from '../hooks/useLPBalance';
import { useUserPositions } from '../hooks/useUserPositions';
import { TokenSelector } from '../components/TokenSelector';
import type { Token } from '../config/tokens';
import { parseTokenAmount, formatTokenAmount, calculateOptimalLiquidity, calculateLPTokens } from '../utils/calculations';
import { formatNumber } from '../utils/formatting';
import { getExplorerUrl } from '../config/constants';

export const LiquidityPage: FC = () => {
  const { connected } = useWallet();
  const { addLiquidity, removeLiquidity, loading } = useLiquidity();

  const [mode, setMode] = useState<'add' | 'remove'>('add');
  const [amountA, setAmountA] = useState('');
  const [amountB, setAmountB] = useState('');
  const [lpAmount, setLpAmount] = useState('');
  const [slippage, setSlippage] = useState(1.0);
  const [txSignature, setTxSignature] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Selected tokens
  const [tokenA, setTokenA] = useState<Token | undefined>();
  const [tokenB, setTokenB] = useState<Token | undefined>();

  const tokenAMint = tokenA ? (() => {
    try {
      return new PublicKey(tokenA.mint);
    } catch {
      return undefined;
    }
  })() : undefined;

  const tokenBMint = tokenB ? (() => {
    try {
      return new PublicKey(tokenB.mint);
    } catch {
      return undefined;
    }
  })() : undefined;

  const { poolInfo, loading: poolLoading } = usePool(tokenAMint, tokenBMint);

  // Debug logging
  console.log('Liquidity page state:', {
    tokenA: tokenA?.symbol,
    tokenB: tokenB?.symbol,
    poolInfo: poolInfo ? 'exists' : 'null',
    poolLoading
  });

  // Fetch token balances
  const { balance: balanceA } = useTokenBalance(tokenAMint);
  const { balance: balanceB } = useTokenBalance(tokenBMint);
  const { balance: lpBalance } = useLPBalance(tokenAMint, tokenBMint);

  // Fetch user positions
  const { positions, loading: positionsLoading } = useUserPositions();

  const handleAddLiquidity = async () => {
    if (!tokenAMint || !tokenBMint || !connected) return;

    setError(null);
    setTxSignature(null);

    try {
      const amountABigInt = parseTokenAmount(amountA);
      const amountBBigInt = parseTokenAmount(amountB);

      let finalAmountA = amountABigInt;
      let finalAmountB = amountBBigInt;

      // If pool exists, calculate optimal amounts to match pool ratio
      if (poolInfo) {
        const optimal = calculateOptimalLiquidity(
          amountABigInt,
          amountBBigInt,
          poolInfo.reserveA,
          poolInfo.reserveB
        );
        finalAmountA = optimal.amountA;
        finalAmountB = optimal.amountB;
      }

      const minAmountA = (finalAmountA * BigInt(Math.floor((100 - slippage) * 100))) / 10000n;
      const minAmountB = (finalAmountB * BigInt(Math.floor((100 - slippage) * 100))) / 10000n;

      const signature = await addLiquidity(
        tokenAMint,
        tokenBMint,
        finalAmountA,
        finalAmountB,
        minAmountA,
        minAmountB
      );

      setTxSignature(signature);
      setAmountA('');
      setAmountB('');
    } catch (err: any) {
      setError(err.message || 'Failed to add liquidity');
    }
  };

  const handleRemoveLiquidity = async () => {
    if (!poolInfo || !tokenAMint || !tokenBMint || !connected) return;

    setError(null);
    setTxSignature(null);

    try {
      const lpAmountBigInt = parseTokenAmount(lpAmount);
      const minAmountA = (lpAmountBigInt * poolInfo.reserveA / poolInfo.lpSupply * BigInt(Math.floor((100 - slippage) * 100))) / 10000n;
      const minAmountB = (lpAmountBigInt * poolInfo.reserveB / poolInfo.lpSupply * BigInt(Math.floor((100 - slippage) * 100))) / 10000n;

      const signature = await removeLiquidity(
        tokenAMint,
        tokenBMint,
        lpAmountBigInt,
        minAmountA,
        minAmountB
      );

      setTxSignature(signature);
      setLpAmount('');
    } catch (err: any) {
      setError(err.message || 'Failed to remove liquidity');
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      <div className="card">
        {/* Mode Selector */}
        <div className="flex items-center space-x-2 mb-6">
          <button
            onClick={() => setMode('add')}
            className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-xl font-semibold transition-colors ${
              mode === 'add'
                ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:text-gray-100'
            }`}
          >
            <Plus className="w-5 h-5" />
            <span>Add Liquidity</span>
          </button>
          <button
            onClick={() => setMode('remove')}
            className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-xl font-semibold transition-colors ${
              mode === 'remove'
                ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:text-gray-100'
            }`}
          >
            <Minus className="w-5 h-5" />
            <span>Remove Liquidity</span>
          </button>
        </div>

        {mode === 'add' ? (
          <>
            {/* Add Liquidity Form */}
            <div className="space-y-4 mb-4">
              <div className="bg-gray-800/50 rounded-xl p-4">
                <label className="text-sm text-gray-400 mb-2 block">Token A Amount</label>
                <div className="flex items-center gap-3 mb-2">
                  <input
                    type="text"
                    value={amountA}
                    onChange={(e) => {
                      const value = e.target.value;
                      // Allow empty or valid decimal numbers
                      if (value === '' || /^\d*\.?\d*$/.test(value)) {
                        // Check decimal places
                        const decimalParts = value.split('.');
                        const maxDecimals = tokenA?.decimals || 9;
                        if (decimalParts.length > 1 && decimalParts[1].length > maxDecimals) {
                          return; // Don't update if more decimal places than token supports
                        }

                        try {
                          // Check if amount exceeds balance
                          if (value && balanceA > 0n) {
                            const inputAmount = parseTokenAmount(value);
                            if (inputAmount <= balanceA) {
                              setAmountA(value);
                            }
                          } else {
                            setAmountA(value);
                          }
                        } catch {
                          // Invalid input, don't update
                        }
                      }
                    }}
                    placeholder="0.0"
                    className="bg-transparent text-2xl font-semibold outline-none flex-1 text-white placeholder-gray-500 min-w-0"
                  />
                  <TokenSelector
                    selectedToken={tokenA}
                    onSelectToken={setTokenA}
                    excludeToken={tokenB}
                  />
                </div>
                <div className="text-sm text-gray-400">
                  Balance: {tokenA ? formatTokenAmount(balanceA, tokenA.decimals) : '0.00'}
                </div>
              </div>

              <div className="bg-gray-800/50 rounded-xl p-4">
                <label className="text-sm text-gray-400 mb-2 block">Token B Amount</label>
                <div className="flex items-center gap-3 mb-2">
                  <input
                    type="text"
                    value={amountB}
                    onChange={(e) => {
                      const value = e.target.value;
                      // Allow empty or valid decimal numbers
                      if (value === '' || /^\d*\.?\d*$/.test(value)) {
                        // Check decimal places
                        const decimalParts = value.split('.');
                        const maxDecimals = tokenB?.decimals || 9;
                        if (decimalParts.length > 1 && decimalParts[1].length > maxDecimals) {
                          return; // Don't update if more decimal places than token supports
                        }

                        try {
                          // Check if amount exceeds balance
                          if (value && balanceB > 0n) {
                            const inputAmount = parseTokenAmount(value);
                            if (inputAmount <= balanceB) {
                              setAmountB(value);
                            }
                          } else {
                            setAmountB(value);
                          }
                        } catch {
                          // Invalid input, don't update
                        }
                      }
                    }}
                    placeholder="0.0"
                    className="bg-transparent text-2xl font-semibold outline-none flex-1 text-white placeholder-gray-500 min-w-0"
                  />
                  <TokenSelector
                    selectedToken={tokenB}
                    onSelectToken={setTokenB}
                    excludeToken={tokenA}
                  />
                </div>
                <div className="text-sm text-gray-400">
                  Balance: {tokenB ? formatTokenAmount(balanceB, tokenB.decimals) : '0.00'}
                </div>
              </div>
            </div>

            {poolInfo && amountA && amountB && tokenA && tokenB && (() => {
              try {
                const amountABigInt = parseTokenAmount(amountA);
                const lpTokens = calculateLPTokens(amountABigInt, poolInfo.reserveA, poolInfo.lpSupply);
                const newSupply = poolInfo.lpSupply + lpTokens;
                const sharePercent = newSupply > 0n ? (Number(lpTokens * 10000n / newSupply) / 100) : 0;
                return (
                  <div className="bg-gray-800/30 rounded-xl p-4 mb-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Current Rate</span>
                      <span className="text-white">1 {tokenA.symbol} = {formatNumber(poolInfo.priceAtoB, 6)} {tokenB.symbol}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Share of Pool</span>
                      <span className="text-white">{formatNumber(sharePercent, 2)}%</span>
                    </div>
                  </div>
                );
              } catch {
                return null;
              }
            })()}

            {!poolInfo && tokenA && tokenB && (
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3 mb-4">
                <p className="text-blue-400 text-sm">
                  Pool doesn't exist. First liquidity will create the pool.
                </p>
              </div>
            )}

            <button
              onClick={handleAddLiquidity}
              disabled={!connected || !tokenA || !tokenB || !amountA || !amountB || loading}
              className="btn-primary w-full flex items-center justify-center"
            >
              {loading ? (
                <RefreshCw className="w-5 h-5 animate-spin" />
              ) : poolInfo ? (
                'Add Liquidity'
              ) : (
                'Create Pool & Add Liquidity'
              )}
            </button>
          </>
        ) : (
          <>
            {/* Remove Liquidity Form */}
            <div className="space-y-4 mb-4">
              <div className="bg-gray-800/50 rounded-xl p-4">
                <label className="text-sm text-gray-400 mb-2 block text-center">Select Pool</label>
                <div className="flex items-center justify-center gap-3">
                  <TokenSelector
                    selectedToken={tokenA}
                    onSelectToken={setTokenA}
                    excludeToken={tokenB}
                  />
                  <span className="text-gray-400">/</span>
                  <TokenSelector
                    selectedToken={tokenB}
                    onSelectToken={setTokenB}
                    excludeToken={tokenA}
                  />
                </div>
              </div>

              <div className="bg-gray-800/50 rounded-xl p-4">
                <label className="text-sm text-gray-400 mb-2 block">LP Token Amount</label>
                <div className="flex items-center gap-3 mb-2">
                  <input
                    type="text"
                    value={lpAmount}
                    onChange={(e) => {
                      const value = e.target.value;
                      // Allow empty or valid decimal numbers
                      if (value === '' || /^\d*\.?\d*$/.test(value)) {
                        // Check decimal places - max 9
                        const decimalParts = value.split('.');
                        if (decimalParts.length > 1 && decimalParts[1].length > 9) {
                          return; // Don't update if more than 9 decimal places
                        }

                        try {
                          // Check if amount exceeds balance
                          if (value && lpBalance > 0n) {
                            const inputAmount = parseTokenAmount(value);
                            if (inputAmount <= lpBalance) {
                              setLpAmount(value);
                            }
                          } else {
                            setLpAmount(value);
                          }
                        } catch {
                          // Invalid input, don't update
                        }
                      }
                    }}
                    placeholder="0.0"
                    className="bg-transparent text-2xl font-semibold outline-none flex-1 text-white placeholder-gray-500 min-w-0"
                  />
                  <span className="font-bold text-white">LP</span>
                </div>
                <div className="text-sm text-gray-400">
                  Balance: {tokenA && tokenB ? formatTokenAmount(lpBalance, 9) : '0.00'}
                </div>
              </div>

              <div className="flex items-center space-x-2">
                {[25, 50, 75, 100].map((percent) => (
                  <button
                    key={percent}
                    onClick={() => {
                      if (lpBalance > 0n) {
                        const amount = (lpBalance * BigInt(percent)) / 100n;
                        setLpAmount(formatTokenAmount(amount, 9));
                      }
                    }}
                    className="flex-1 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm font-medium text-white transition-colors"
                  >
                    {percent}%
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleRemoveLiquidity}
              disabled={
                !connected ||
                !tokenA ||
                !tokenB ||
                !lpAmount ||
                lpAmount === '0' ||
                lpAmount === '0.0' ||
                parseFloat(lpAmount) === 0 ||
                loading
              }
              className="btn-primary w-full"
            >
              {loading ? 'Removing...' : 'Remove Liquidity'}
            </button>
          </>
        )}

        {/* Messages */}
        {error && (
          <div className="flex items-start space-x-2 p-4 bg-red-500/10 border border-red-500/20 rounded-xl mt-4">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-400">{error}</p>
          </div>
        )}

        {txSignature && (
          <div className="flex items-start space-x-2 p-4 bg-green-500/10 border border-green-500/20 rounded-xl mt-4">
            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
            <div className="text-sm flex-1">
              <p className="text-green-500 font-medium">Transaction Successful!</p>
              <a
                href={getExplorerUrl(`/tx/${txSignature}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 hover:text-blue-300"
              >
                View on Explorer
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Your Positions */}
      <div className="card mt-4">
        <h3 className="text-lg font-bold mb-4 text-white">Your Liquidity Positions</h3>
        {positionsLoading ? (
          <div className="text-center py-8 text-gray-400">
            <p>Loading positions...</p>
          </div>
        ) : positions.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <p>No liquidity positions found</p>
            <p className="text-sm mt-2">Add liquidity to a pool to get started</p>
          </div>
        ) : (
          <div className="space-y-3">
            {positions.map((position) => (
              <div
                key={position.poolAddress.toString()}
                className="bg-gray-800/50 rounded-xl p-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <div className="flex -space-x-1">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center text-xs font-bold border-2 border-gray-800">
                        {position.tokenASymbol}
                      </div>
                      <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-600 flex items-center justify-center text-xs font-bold border-2 border-gray-800">
                        {position.tokenBSymbol}
                      </div>
                    </div>
                    <span className="font-semibold text-white">
                      {position.tokenASymbol} / {position.tokenBSymbol}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-400">Share of Pool</p>
                    <p className="text-lg font-bold text-white">{formatNumber(position.shareOfPool, 2)}%</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-400">Your {position.tokenASymbol}</p>
                    <p className="font-semibold text-white">
                      {formatNumber(Number(position.lpBalance * position.reserveA / position.lpSupply) / 1e9, 2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400">Your {position.tokenBSymbol}</p>
                    <p className="font-semibold text-white">
                      {formatNumber(Number(position.lpBalance * position.reserveB / position.lpSupply) / 1e9, 2)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
