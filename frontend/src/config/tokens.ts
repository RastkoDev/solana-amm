import { PublicKey } from '@solana/web3.js';

export interface Token {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  logoURI: string;
}

// Test tokens for devnet
export const KNOWN_TOKENS: Token[] = [
  {
    symbol: 'TKA',
    name: 'Token A',
    mint: '6P52g8wRcYG3duKPgzftzkEDx2Hg54tHDRAg95wxWQsJ',
    decimals: 9,
    logoURI: '🔴',
  },
  {
    symbol: 'TKB',
    name: 'Token B',
    mint: '91L4PFXVXvDG1N3AgDjxuckUL3xGn5RCyyP8snX1631z',
    decimals: 9,
    logoURI: '🔵',
  },
  {
    symbol: 'TKC',
    name: 'Token C',
    mint: 'HrrnL8NdizMiRKEL5CpHikiwu3kAK5d1P5kzsqTYdCWD',
    decimals: 9,
    logoURI: '🟢',
  },
];

export function getTokenByMint(mint: string): Token | undefined {
  return KNOWN_TOKENS.find((token) => token.mint === mint);
}

export function getTokenBySymbol(symbol: string): Token | undefined {
  return KNOWN_TOKENS.find((token) => token.symbol === symbol);
}
