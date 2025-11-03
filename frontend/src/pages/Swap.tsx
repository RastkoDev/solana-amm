import { useState, useEffect } from 'react';
import type { FC } from 'react';
import { PublicKey } from '@solana/web3.js';
import { useWallet } from '@solana/wallet-adapter-react';
import { ArrowDown, Settings, RefreshCw, AlertCircle, CheckCircle } from 'lucide-react';
import { usePool } from '../hooks/usePool';
import { useSwap } from '../hooks/useSwap';
import { useTokenBalance } from '../hooks/useTokenBalance';
import { TokenSelector } from '../components/TokenSelector';
import type { Token } from '../config/tokens';
import { calculateSwapOutput, calculatePriceImpact, parseTokenAmount, formatTokenAmount } from '../utils/calculations';
import { formatNumber, formatPercentage } from '../utils/formatting';
import { DEFAULT_SLIPPAGE, getExplorerUrl } from '../config/constants';

export const SwapPage: FC = () => {
  const { connected } = useWallet();
  const { executeSwap, loading: swapLoading } = useSwap();

  // Selected tokens
  const [tokenIn, setTokenIn] = useState<Token | undefined>();
  const [tokenOut, setTokenOut] = useState<Token | undefined>();

  const [amountIn, setAmountIn] = useState('');
  const [amountOut, setAmountOut] = useState('');
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);
  const [showSettings, setShowSettings] = useState(false);
  const [txSignature, setTxSignature] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tokenInMint = tokenIn ? (() => {
    try {
      return new PublicKey(tokenIn.mint);
    } catch {
      return undefined;
    }
  })() : undefined;

  const tokenOutMint = tokenOut ? (() => {
    try {
      return new PublicKey(tokenOut.mint);
    } catch {
      return undefined;
    }
  })() : undefined;

  const { poolInfo, loading: poolLoading } = usePool(tokenInMint, tokenOutMint);

  const priceImpact = amountIn && poolInfo
    ? calculatePriceImpact(
        parseTokenAmount(amountIn),
        poolInfo.reserveA,
        poolInfo.reserveB
      )
    : 0;

  useEffect(() => {
    if (amountIn && poolInfo) {
      try {
        const amountInBigInt = parseTokenAmount(amountIn);
        const output = calculateSwapOutput(
          amountInBigInt,
          poolInfo.reserveA,
          poolInfo.reserveB
        );
        setAmountOut(formatTokenAmount(output));
      } catch (err) {
        setAmountOut('0');
      }
    } else {
      setAmountOut('');
    }
  }, [amountIn, poolInfo]);

  const handleSwap = async () => {
    if (!poolInfo || !amountIn || !tokenInMint || !tokenOutMint || !connected) return;

    setError(null);
    setTxSignature(null);

    try {
      const amountInBigInt = parseTokenAmount(amountIn);
      const amountOutBigInt = parseTokenAmount(amountOut);
      const minAmountOut = (amountOutBigInt * BigInt(Math.floor((100 - slippage) * 100))) / 10000n;

      const signature = await executeSwap(
        tokenInMint,
        tokenOutMint,
        amountInBigInt,
        minAmountOut,
        poolInfo.address,
        poolInfo.tokenAAccount,
        poolInfo.tokenBAccount
      );

      setTxSignature(signature);
      setAmountIn('');
      setAmountOut('');
    } catch (err: any) {
      setError(err.message || 'Swap failed');
    }
  };

  // Fetch wallet token balances for selected tokens
  const { balance: balanceIn } = useTokenBalance(tokenInMint);
  const { balance: balanceOut } = useTokenBalance(tokenOutMint);

  return (
    <div className="max-w-lg mx-auto">
      <div className="card">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">Swap</h2>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors text-white"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>

        {/* Settings Panel */}
        {showSettings && (
          <div className="mb-6 p-4 bg-gray-800/30 rounded-xl space-y-3">
            <div>
              <label className="text-sm text-gray-400 mb-1 block">
                Slippage Tolerance
              </label>
              <div className="flex items-center space-x-2">
                {[0.5, 1, 2].map((value) => (
                  <button
                    key={value}
                    onClick={() => setSlippage(value)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      slippage === value
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-800 text-gray-400 hover:text-gray-100'
                    }`}
                  >
                    {value}%
                  </button>
                ))}
                <input
                  type="number"
                  value={slippage}
                  onChange={(e) => setSlippage(parseFloat(e.target.value) || 0)}
                  className="input-field flex-1 py-2 text-white"
                  placeholder="Custom"
                  step="0.1"
                />
              </div>
            </div>
          </div>
        )}

        {/* Input Token */}
        <div className="space-y-2 mb-2">
          <label className="text-sm text-gray-400">You Pay</label>
          <div className="bg-gray-800/50 rounded-xl p-4">
            <div className="flex items-center gap-3 mb-2">
              <input
                type="text"
                value={amountIn}
                onChange={(e) => {
                  const value = e.target.value;
                  // Allow empty or valid decimal numbers
                  if (value === '' || /^\d*\.?\d*$/.test(value)) {
                    // Check decimal places
                    const decimalParts = value.split('.');
                    const maxDecimals = tokenIn?.decimals || 9;
                    if (decimalParts.length > 1 && decimalParts[1].length > maxDecimals) {
                      return; // Don't update if more decimal places than token supports
                    }

                    try {
                      // Check if amount exceeds balance
                      if (value && balanceIn > 0n) {
                        const inputAmount = parseTokenAmount(value);
                        if (inputAmount <= balanceIn) {
                          setAmountIn(value);
                        }
                      } else {
                        setAmountIn(value);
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
                selectedToken={tokenIn}
                onSelectToken={setTokenIn}
                excludeToken={tokenOut}
              />
            </div>
            <div className="text-sm text-gray-400">
              Balance: {tokenIn ? formatTokenAmount(balanceIn, tokenIn.decimals) : '0.00'}
            </div>
          </div>
        </div>

        {/* Swap Direction Button */}
        <div className="flex justify-center -my-1 relative z-10">
          <button
            onClick={() => {
              // Swap tokens
              const temp = tokenIn;
              setTokenIn(tokenOut);
              setTokenOut(temp);
              setAmountIn('');
              setAmountOut('');
            }}
            className="p-2 bg-gray-800 hover:bg-gray-700 rounded-xl border-4 border-gray-900 transition-colors"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
        </div>

        {/* Output Token */}
        <div className="space-y-2 mb-4">
          <label className="text-sm text-gray-400">You Receive</label>
          <div className="bg-gray-800/50 rounded-xl p-4">
            <div className="flex items-center gap-3 mb-2">
              <input
                type="text"
                value={amountOut}
                readOnly
                placeholder="0.0"
                className="bg-transparent text-2xl font-semibold outline-none flex-1 text-white placeholder-gray-500 min-w-0"
              />
              <TokenSelector
                selectedToken={tokenOut}
                onSelectToken={setTokenOut}
                excludeToken={tokenIn}
              />
            </div>
            <div className="text-sm text-gray-400">
              Balance: {tokenOut ? formatTokenAmount(balanceOut, tokenOut.decimals) : '0.00'}
            </div>
          </div>
        </div>

        {/* Swap Details */}
        {amountIn && amountOut && poolInfo && tokenIn && tokenOut && (
          <div className="bg-gray-800/30 rounded-xl p-4 mb-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">Price</span>
              <span className="text-white">1 {tokenIn.symbol} = {formatNumber(poolInfo.priceAtoB, 6)} {tokenOut.symbol}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Price Impact</span>
              <span className={priceImpact > 5 ? 'text-red-400' : 'text-green-400'}>
                {formatPercentage(priceImpact)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Fee (0.3%)</span>
              <span className="text-white">{formatNumber(parseFloat(amountIn) * 0.003, 6)} SOL</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Minimum Received</span>
              <span className="text-white">{formatNumber(parseFloat(amountOut) * (1 - slippage / 100), 6)} {tokenOut.symbol}</span>
            </div>
          </div>
        )}

        {/* Price Impact Warning */}
        {priceImpact > 5 && (
          <div className="flex items-start space-x-2 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl mb-4">
            <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="text-yellow-500 font-medium">High Price Impact</p>
              <p className="text-gray-400">This swap will significantly move the market price.</p>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="flex items-start space-x-2 p-4 bg-red-500/10 border border-red-500/20 rounded-xl mb-4">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-400">{error}</p>
          </div>
        )}

        {/* Success Message */}
        {txSignature && (
          <div className="flex items-start space-x-2 p-4 bg-green-500/10 border border-green-500/20 rounded-xl mb-4">
            <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
            <div className="text-sm flex-1">
              <p className="text-green-500 font-medium">Swap Successful!</p>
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

        {/* Swap Button */}
        {!connected ? (
          <div className="text-center p-4 bg-gray-800/30 rounded-xl">
            <p className="text-gray-400">Connect your wallet to swap</p>
          </div>
        ) : !tokenIn || !tokenOut ? (
          <button disabled className="btn-primary w-full opacity-50">
            Select both tokens
          </button>
        ) : poolLoading ? (
          <button disabled className="btn-primary w-full">
            <RefreshCw className="w-5 h-5 animate-spin mr-2" />
            Loading Pool...
          </button>
        ) : !poolInfo ? (
          <div className="text-center p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
            <p className="text-yellow-500 text-sm">Pool doesn't exist for this token pair</p>
            <p className="text-gray-400 text-xs mt-1">Create it by adding liquidity first</p>
          </div>
        ) : (
          <button
            onClick={handleSwap}
            disabled={!amountIn || !amountOut || swapLoading}
            className="btn-primary w-full flex items-center justify-center"
          >
            {swapLoading ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              'Swap'
            )}
          </button>
        )}
      </div>
    </div>
  );
};
