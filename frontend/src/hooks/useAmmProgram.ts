import { useMemo } from 'react';
import { useAnchorWallet, useConnection } from '@solana/wallet-adapter-react';
import { AnchorProvider, Program } from '@coral-xyz/anchor';
import type { Idl } from '@coral-xyz/anchor';
import { PROGRAM_ID } from '../config/constants';

// Import the IDL - you'll need to copy this from target/idl/solana_amm.json after building
import IDL from '../../../target/idl/solana_amm.json';

export function useAmmProgram() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();

  const program = useMemo(() => {
    if (!wallet) return null;

    const provider = new AnchorProvider(
      connection,
      wallet,
      { commitment: 'confirmed' }
    );

    return new Program(IDL as unknown as Idl, provider);
  }, [connection, wallet]);

  return program;
}
