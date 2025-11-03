import { useState, useCallback } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey, SystemProgram, Keypair, Transaction } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress, createAssociatedTokenAccountInstruction } from '@solana/spl-token';
import { useAmmProgram } from './useAmmProgram';
import { BN } from '@coral-xyz/anchor';
import { orderTokenMints } from '../utils/calculations';

export function useLiquidity() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const program = useAmmProgram();
  const [loading, setLoading] = useState(false);

  const addLiquidity = useCallback(
    async (
      tokenAMint: PublicKey,
      tokenBMint: PublicKey,
      amountA: bigint,
      amountB: bigint,
      minAmountA: bigint,
      minAmountB: bigint
    ): Promise<string> => {
      if (!program || !publicKey) {
        throw new Error('Wallet not connected');
      }

      setLoading(true);

      try {
        // Order tokens consistently
        const [orderedTokenA, orderedTokenB] = orderTokenMints(tokenAMint, tokenBMint);

        // Check if we need to swap amounts based on token ordering
        const tokensSwapped = orderedTokenA.toString() !== tokenAMint.toString();
        const orderedAmountA = tokensSwapped ? amountB : amountA;
        const orderedAmountB = tokensSwapped ? amountA : amountB;
        const orderedMinAmountA = tokensSwapped ? minAmountB : minAmountA;
        const orderedMinAmountB = tokensSwapped ? minAmountA : minAmountB;

        // Derive PDAs
        const [poolPda] = PublicKey.findProgramAddressSync(
          [Buffer.from('pool'), orderedTokenA.toBuffer(), orderedTokenB.toBuffer()],
          program.programId
        );

        const [lpMintPda] = PublicKey.findProgramAddressSync(
          [Buffer.from('lp_mint'), orderedTokenA.toBuffer(), orderedTokenB.toBuffer()],
          program.programId
        );

        // Check if pool exists
        const poolAccountInfo = await connection.getAccountInfo(poolPda);

        // If pool doesn't exist, initialize it first
        if (!poolAccountInfo) {
          console.log('Pool does not exist, initializing...');

          // Generate keypairs for pool token accounts (required by program's init constraint)
          const poolTokenAKeypair = Keypair.generate();
          const poolTokenBKeypair = Keypair.generate();

          await program.methods
            .initializePool()
            .accounts({
              pool: poolPda,
              tokenAMint: orderedTokenA,
              tokenBMint: orderedTokenB,
              lpMint: lpMintPda,
              poolTokenA: poolTokenAKeypair.publicKey,
              poolTokenB: poolTokenBKeypair.publicKey,
              payer: publicKey,
              systemProgram: SystemProgram.programId,
              tokenProgram: TOKEN_PROGRAM_ID,
            })
            .signers([poolTokenAKeypair, poolTokenBKeypair])
            .rpc();

          console.log('Pool initialized successfully');
        }

        // Get pool data
        const pool = await program.account.pool.fetch(poolPda) as any;

        // Get user token accounts (using ordered tokens)
        const userTokenA = await getAssociatedTokenAddress(orderedTokenA, publicKey);
        const userTokenB = await getAssociatedTokenAddress(orderedTokenB, publicKey);
        const userLpAccount = await getAssociatedTokenAddress(lpMintPda, publicKey);
        const poolLpAccount = await getAssociatedTokenAddress(lpMintPda, poolPda, true);

        // Create instructions for accounts that don't exist
        const instructions = [];

        // Check if user LP account exists
        const userLpAccountInfo = await connection.getAccountInfo(userLpAccount);
        if (!userLpAccountInfo) {
          instructions.push(
            createAssociatedTokenAccountInstruction(
              publicKey,
              userLpAccount,
              publicKey,
              lpMintPda
            )
          );
        }

        // Check if pool LP account exists
        const poolLpAccountInfo = await connection.getAccountInfo(poolLpAccount);
        if (!poolLpAccountInfo) {
          instructions.push(
            createAssociatedTokenAccountInstruction(
              publicKey,
              poolLpAccount,
              poolPda,
              lpMintPda
            )
          );
        }

        const tx = await program.methods
          .addLiquidity(
            new BN(orderedAmountA.toString()),
            new BN(orderedAmountB.toString()),
            new BN(orderedMinAmountA.toString()),
            new BN(orderedMinAmountB.toString())
          )
          .accounts({
            pool: poolPda,
            lpMint: lpMintPda,
            poolTokenA: pool.tokenAAccount,
            poolTokenB: pool.tokenBAccount,
            userTokenA,
            userTokenB,
            userLpAccount,
            poolLpAccount,
            user: publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .preInstructions(instructions)
          .rpc();

        return tx;
      } catch (error) {
        console.error('Add liquidity error:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [program, connection, publicKey]
  );

  const removeLiquidity = useCallback(
    async (
      tokenAMint: PublicKey,
      tokenBMint: PublicKey,
      lpAmount: bigint,
      minAmountA: bigint,
      minAmountB: bigint
    ): Promise<string> => {
      if (!program || !publicKey) {
        throw new Error('Wallet not connected');
      }

      setLoading(true);

      try {
        // Order tokens consistently
        const [orderedTokenA, orderedTokenB] = orderTokenMints(tokenAMint, tokenBMint);

        // Check if we need to swap amounts based on token ordering
        const tokensSwapped = orderedTokenA.toString() !== tokenAMint.toString();
        const orderedMinAmountA = tokensSwapped ? minAmountB : minAmountA;
        const orderedMinAmountB = tokensSwapped ? minAmountA : minAmountB;

        // Derive PDAs
        const [poolPda] = PublicKey.findProgramAddressSync(
          [Buffer.from('pool'), orderedTokenA.toBuffer(), orderedTokenB.toBuffer()],
          program.programId
        );

        const [lpMintPda] = PublicKey.findProgramAddressSync(
          [Buffer.from('lp_mint'), orderedTokenA.toBuffer(), orderedTokenB.toBuffer()],
          program.programId
        );

        // Get pool data
        const pool = await program.account.pool.fetch(poolPda) as any;

        // Get user token accounts (using ordered tokens)
        const userTokenA = await getAssociatedTokenAddress(orderedTokenA, publicKey);
        const userTokenB = await getAssociatedTokenAddress(orderedTokenB, publicKey);
        const userLpAccount = await getAssociatedTokenAddress(lpMintPda, publicKey);

        const tx = await program.methods
          .removeLiquidity(
            new BN(lpAmount.toString()),
            new BN(orderedMinAmountA.toString()),
            new BN(orderedMinAmountB.toString())
          )
          .accounts({
            pool: poolPda,
            lpMint: lpMintPda,
            poolTokenA: pool.tokenAAccount,
            poolTokenB: pool.tokenBAccount,
            userTokenA,
            userTokenB,
            userLpAccount,
            user: publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();

        return tx;
      } catch (error) {
        console.error('Remove liquidity error:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [program, connection, publicKey]
  );

  return {
    addLiquidity,
    removeLiquidity,
    loading,
  };
}
