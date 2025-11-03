import { FC, useState } from 'react';
import { PublicKey } from '@solana/web3.js';

interface TokenInputProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  tokenAddress: string;
  onTokenAddressChange: (address: string) => void;
  tokenSymbol: string;
  balance?: string;
}

export const TokenInput: FC<TokenInputProps> = ({
  label,
  value,
  onValueChange,
  tokenAddress,
  onTokenAddressChange,
  tokenSymbol,
  balance = '0.00',
}) => {
  const [showAddressInput, setShowAddressInput] = useState(false);

  return (
    <div className="bg-gray-800/50 rounded-xl p-4">
      <label className="text-sm text-gray-400 mb-2 block">{label}</label>

      {/* Token Address Input */}
      {showAddressInput ? (
        <div className="mb-3">
          <input
            type="text"
            value={tokenAddress}
            onChange={(e) => onTokenAddressChange(e.target.value)}
            placeholder="Enter token mint address"
            className="input-field text-sm py-2"
          />
          <button
            onClick={() => setShowAddressInput(false)}
            className="text-xs text-blue-400 hover:text-blue-300 mt-1"
          >
            Done
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between mb-2">
          <input
            type="text"
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
            placeholder="0.0"
            className="bg-transparent text-2xl font-semibold outline-none flex-1"
          />
          <button
            onClick={() => setShowAddressInput(true)}
            className="font-bold text-blue-400 hover:text-blue-300 transition-colors"
          >
            {tokenSymbol || 'Select Token'}
          </button>
        </div>
      )}

      <div className="flex justify-between text-sm text-gray-400">
        <span>Balance: {balance}</span>
        {tokenAddress && (
          <span className="text-xs truncate max-w-[120px]">{tokenAddress.slice(0, 4)}...{tokenAddress.slice(-4)}</span>
        )}
      </div>
    </div>
  );
};
