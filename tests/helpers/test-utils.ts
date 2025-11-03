import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SolanaAmm } from "../../target/types/solana_amm";
import {
  createMint,
  createAccount,
  mintTo,
  getOrCreateAssociatedTokenAccount,
} from "@solana/spl-token";
import { PublicKey } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey("CidTPS8bZmPexFn1r4JwbtmZ8g51JSY8VaxvA94zYbfC");
export const DECIMALS = 9;
export const INITIAL_MINT_AMOUNT = 1_000_000_000_000; // 1000 tokens with 9 decimals

export interface TestContext {
  program: Program<SolanaAmm>;
  provider: anchor.AnchorProvider;
  payer: anchor.Wallet;
  tokenAMint: PublicKey;
  tokenBMint: PublicKey;
  userTokenA: PublicKey;
  userTokenB: PublicKey;
  poolPda: PublicKey;
  lpMintPda: PublicKey;
  poolTokenA: PublicKey;
  poolTokenB: PublicKey;
  userLpAccount: PublicKey;
  poolLpAccount: PublicKey;
}

/**
 * Creates and initializes token mints and user accounts
 */
export async function setupTokens(
  provider: anchor.AnchorProvider,
  payer: anchor.Wallet
): Promise<{
  tokenAMint: PublicKey;
  tokenBMint: PublicKey;
  userTokenA: PublicKey;
  userTokenB: PublicKey;
}> {
  const tokenAMint = await createMint(
    provider.connection,
    payer.payer,
    payer.publicKey,
    null,
    DECIMALS
  );

  const tokenBMint = await createMint(
    provider.connection,
    payer.payer,
    payer.publicKey,
    null,
    DECIMALS
  );

  const userTokenA = await createAccount(
    provider.connection,
    payer.payer,
    tokenAMint,
    payer.publicKey
  );

  const userTokenB = await createAccount(
    provider.connection,
    payer.payer,
    tokenBMint,
    payer.publicKey
  );

  await mintTo(
    provider.connection,
    payer.payer,
    tokenAMint,
    userTokenA,
    payer.publicKey,
    INITIAL_MINT_AMOUNT
  );

  await mintTo(
    provider.connection,
    payer.payer,
    tokenBMint,
    userTokenB,
    payer.publicKey,
    INITIAL_MINT_AMOUNT
  );

  return { tokenAMint, tokenBMint, userTokenA, userTokenB };
}

/**
 * Derives PDA addresses for pool and LP mint
 */
export function derivePdas(
  program: Program<SolanaAmm>,
  tokenAMint: PublicKey,
  tokenBMint: PublicKey
): { poolPda: PublicKey; lpMintPda: PublicKey } {
  const [poolPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("pool"), tokenAMint.toBuffer(), tokenBMint.toBuffer()],
    program.programId
  );

  const [lpMintPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("lp_mint"), tokenAMint.toBuffer(), tokenBMint.toBuffer()],
    program.programId
  );

  return { poolPda, lpMintPda };
}

/**
 * Creates LP token accounts for user and pool
 */
export async function setupLpAccounts(
  provider: anchor.AnchorProvider,
  payer: anchor.Wallet,
  lpMintPda: PublicKey,
  poolPda: PublicKey
): Promise<{ userLpAccount: PublicKey; poolLpAccount: PublicKey }> {
  const userLpAccount = await createAccount(
    provider.connection,
    payer.payer,
    lpMintPda,
    payer.publicKey
  );

  const poolLpAccountInfo = await getOrCreateAssociatedTokenAccount(
    provider.connection,
    payer.payer,
    lpMintPda,
    poolPda,
    true // allowOwnerOffCurve - allows PDA as owner
  );
  const poolLpAccount = poolLpAccountInfo.address;

  return { userLpAccount, poolLpAccount };
}

/**
 * Helper to wait for transaction finality
 */
export async function waitForTransaction(ms: number = 1000): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}
