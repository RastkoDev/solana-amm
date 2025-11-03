/**
 * Add liquidity to a pool
 *
 * Usage:
 *   ts-node scripts/add-liquidity.ts <TOKEN_A_MINT> <TOKEN_B_MINT> <AMOUNT_A> <AMOUNT_B> [SLIPPAGE_PERCENT]
 *
 * Example:
 *   ts-node scripts/add-liquidity.ts EPj... So1... 100 200 1.0
 */

import { PublicKey } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
} from "@solana/spl-token";
import {
  getProgram,
  derivePoolAddresses,
  confirmTransaction,
  formatAmount,
  getTokenBalance,
} from "./utils";
import * as anchor from "@coral-xyz/anchor";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 4) {
    console.error("❌ Error: Missing required arguments");
    console.log("\nUsage:");
    console.log(
      "  ts-node scripts/add-liquidity.ts <TOKEN_A_MINT> <TOKEN_B_MINT> <AMOUNT_A> <AMOUNT_B> [SLIPPAGE_PERCENT]"
    );
    console.log("\nExample:");
    console.log("  ts-node scripts/add-liquidity.ts EPj... So1... 100 200 1.0");
    console.log("\nArguments:");
    console.log("  SLIPPAGE_PERCENT: Default is 1.0 (1%)");
    process.exit(1);
  }

  const tokenAMint = new PublicKey(args[0]);
  const tokenBMint = new PublicKey(args[1]);
  const amountA = parseFloat(args[2]);
  const amountB = parseFloat(args[3]);
  const slippagePercent = args[4] ? parseFloat(args[4]) : 1.0;

  const DECIMALS = 9;
  const amountALamports = BigInt(Math.floor(amountA * Math.pow(10, DECIMALS)));
  const amountBLamports = BigInt(Math.floor(amountB * Math.pow(10, DECIMALS)));

  const slippageFactor = 1 - slippagePercent / 100;
  const minAmountA = BigInt(Math.floor(Number(amountALamports) * slippageFactor));
  const minAmountB = BigInt(Math.floor(Number(amountBLamports) * slippageFactor));

  console.log("💧 Adding Liquidity");
  console.log("===================\n");
  console.log(`Token A: ${tokenAMint.toBase58()}`);
  console.log(`Token B: ${tokenBMint.toBase58()}`);
  console.log(`Amount A: ${amountA}`);
  console.log(`Amount B: ${amountB}`);
  console.log(`Slippage: ${slippagePercent}%\n`);

  const program = await getProgram();
  const provider = program.provider as any;

  // Derive addresses
  const { poolPda, lpMintPda } = derivePoolAddresses(
    program.programId,
    tokenAMint,
    tokenBMint
  );

  try {
    // Fetch pool
    const pool = await program.account.pool.fetch(poolPda);

    // Get user token accounts
    const userTokenA = await getAssociatedTokenAddress(
      tokenAMint,
      provider.wallet.publicKey
    );
    const userTokenB = await getAssociatedTokenAddress(
      tokenBMint,
      provider.wallet.publicKey
    );
    const userLpAccount = await getAssociatedTokenAddress(
      lpMintPda,
      provider.wallet.publicKey
    );
    const poolLpAccount = await getAssociatedTokenAddress(
      lpMintPda,
      poolPda,
      true
    );

    // Check balances
    const balanceA = await getTokenBalance(provider.connection, userTokenA);
    const balanceB = await getTokenBalance(provider.connection, userTokenB);

    console.log("💰 Current Balances:");
    console.log(`   Token A: ${formatAmount(balanceA)}`);
    console.log(`   Token B: ${formatAmount(balanceB)}\n`);

    if (balanceA < amountALamports) {
      console.error("❌ Insufficient Token A balance");
      process.exit(1);
    }
    if (balanceB < amountBLamports) {
      console.error("❌ Insufficient Token B balance");
      process.exit(1);
    }

    // Create LP account if it doesn't exist
    const instructions = [];
    const accountInfo = await provider.connection.getAccountInfo(userLpAccount);
    if (!accountInfo) {
      console.log("📝 Creating LP token account...");
      instructions.push(
        createAssociatedTokenAccountInstruction(
          provider.wallet.publicKey,
          userLpAccount,
          provider.wallet.publicKey,
          lpMintPda
        )
      );
    }

    // Create pool LP account if it doesn't exist
    const poolLpAccountInfo = await provider.connection.getAccountInfo(
      poolLpAccount
    );
    if (!poolLpAccountInfo) {
      console.log("📝 Creating pool LP token account...");
      instructions.push(
        createAssociatedTokenAccountInstruction(
          provider.wallet.publicKey,
          poolLpAccount,
          poolPda,
          lpMintPda
        )
      );
    }

    console.log("🚀 Adding liquidity...\n");

    const tx = await program.methods
      .addLiquidity(
        new anchor.BN(amountALamports.toString()),
        new anchor.BN(amountBLamports.toString()),
        new anchor.BN(minAmountA.toString()),
        new anchor.BN(minAmountB.toString())
      )
      .accounts({
        pool: poolPda,
        lpMint: lpMintPda,
        poolTokenA: pool.tokenAAccount,
        poolTokenB: pool.tokenBAccount,
        userTokenA: userTokenA,
        userTokenB: userTokenB,
        userLpAccount: userLpAccount,
        poolLpAccount: poolLpAccount,
        user: provider.wallet.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .preInstructions(instructions)
      .rpc();

    await confirmTransaction(provider.connection, tx);

    // Show updated balances
    const newLpBalance = await getTokenBalance(provider.connection, userLpAccount);

    console.log("✅ Liquidity added successfully!\n");
    console.log("📊 Your LP Tokens:");
    console.log(`   Balance: ${formatAmount(newLpBalance)}`);

  } catch (error) {
    console.error("❌ Error adding liquidity:", error);
    throw error;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
