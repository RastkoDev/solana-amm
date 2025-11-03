import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { PublicKey, Connection } from "@solana/web3.js";
import { SolanaAmm } from "../target/types/solana_amm";
import * as fs from "fs";

export interface PoolAddresses {
  poolPda: PublicKey;
  lpMintPda: PublicKey;
  poolTokenA: PublicKey;
  poolTokenB: PublicKey;
}

export function loadKeypair(path: string): anchor.web3.Keypair {
  const secretKey = JSON.parse(fs.readFileSync(path, "utf-8"));
  return anchor.web3.Keypair.fromSecretKey(Uint8Array.from(secretKey));
}

export function getProvider(): anchor.AnchorProvider {
  const connection = new Connection(
    process.env.ANCHOR_PROVIDER_URL || "http://localhost:8899",
    "confirmed"
  );
  const wallet = new anchor.Wallet(
    loadKeypair(
      process.env.ANCHOR_WALLET || `${process.env.HOME}/.config/solana/id.json`
    )
  );
  return new anchor.AnchorProvider(connection, wallet, {
    commitment: "confirmed",
  });
}

export async function getProgram(): Promise<Program<SolanaAmm>> {
  const provider = getProvider();
  anchor.setProvider(provider);

  const idl = JSON.parse(
    fs.readFileSync("./target/idl/solana_amm.json", "utf-8")
  );
  const programId = new PublicKey(idl.metadata.address);

  return new Program(idl, programId, provider) as Program<SolanaAmm>;
}

export function derivePoolAddresses(
  programId: PublicKey,
  tokenAMint: PublicKey,
  tokenBMint: PublicKey
): {
  poolPda: PublicKey;
  poolBump: number;
  lpMintPda: PublicKey;
  lpMintBump: number;
} {
  const [poolPda, poolBump] = PublicKey.findProgramAddressSync(
    [Buffer.from("pool"), tokenAMint.toBuffer(), tokenBMint.toBuffer()],
    programId
  );

  const [lpMintPda, lpMintBump] = PublicKey.findProgramAddressSync(
    [Buffer.from("lp_mint"), tokenAMint.toBuffer(), tokenBMint.toBuffer()],
    programId
  );

  return { poolPda, poolBump, lpMintPda, lpMintBump };
}

export function formatAmount(amount: number | bigint, decimals: number = 9): string {
  const value = Number(amount) / Math.pow(10, decimals);
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  });
}

export async function confirmTransaction(
  connection: Connection,
  signature: string
): Promise<void> {
  console.log(`\n🔄 Transaction: ${signature}`);
  console.log(`   Explorer: https://explorer.solana.com/tx/${signature}?cluster=custom`);

  const latestBlockhash = await connection.getLatestBlockhash();
  await connection.confirmTransaction({
    signature,
    ...latestBlockhash,
  });

  console.log("✅ Transaction confirmed\n");
}

export async function getTokenBalance(
  connection: Connection,
  tokenAccount: PublicKey
): Promise<bigint> {
  const accountInfo = await connection.getTokenAccountBalance(tokenAccount);
  return BigInt(accountInfo.value.amount);
}

export function calculateSwapOutput(
  amountIn: bigint,
  reserveIn: bigint,
  reserveOut: bigint
): bigint {
  const FEE_NUMERATOR = 3n;
  const FEE_DENOMINATOR = 1000n;

  const amountInWithFee = amountIn * (FEE_DENOMINATOR - FEE_NUMERATOR);
  const numerator = amountInWithFee * reserveOut;
  const denominator = reserveIn * FEE_DENOMINATOR + amountInWithFee;

  return numerator / denominator;
}

export function calculatePriceImpact(
  amountIn: bigint,
  reserveIn: bigint,
  reserveOut: bigint
): number {
  const spotPrice = Number(reserveOut) / Number(reserveIn);
  const amountOut = calculateSwapOutput(amountIn, reserveIn, reserveOut);
  const executionPrice = Number(amountOut) / Number(amountIn);

  return ((executionPrice - spotPrice) / spotPrice) * 100;
}
