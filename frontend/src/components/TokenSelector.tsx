import { FC, useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import { KNOWN_TOKENS, type Token } from '../config/tokens';

interface TokenSelectorProps {
  selectedToken?: Token;
  onSelectToken: (token: Token) => void;
  excludeToken?: Token;
}

export const TokenSelector: FC<TokenSelectorProps> = ({
  selectedToken,
  onSelectToken,
  excludeToken,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const availableTokens = excludeToken
    ? KNOWN_TOKENS.filter((token) => token.mint !== excludeToken.mint)
    : KNOWN_TOKENS;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative flex-shrink-0" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-xl transition-colors w-[140px]"
      >
        {selectedToken ? (
          <>
            <span className="text-2xl">{selectedToken.logoURI}</span>
            <span className="font-bold">{selectedToken.symbol}</span>
          </>
        ) : (
          <span className="text-gray-400">Select Token</span>
        )}
        <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 bg-gray-800 rounded-xl border border-gray-700 shadow-xl z-50 max-h-80 overflow-y-auto min-w-[200px] w-max">
          {availableTokens.map((token) => (
            <button
              key={token.mint}
              onClick={() => {
                onSelectToken(token);
                setIsOpen(false);
              }}
              className="w-full flex items-center space-x-3 px-4 py-3 hover:bg-gray-700 transition-colors text-left"
            >
              <span className="text-2xl">{token.logoURI}</span>
              <div className="flex-1 min-w-0">
                <p className="font-bold">{token.symbol}</p>
                <p className="text-xs text-gray-400 truncate">{token.name}</p>
              </div>
              {selectedToken?.mint === token.mint && (
                <span className="text-blue-400">✓</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
