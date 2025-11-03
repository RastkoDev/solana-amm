/**
 * Remove liquidity from a pool
 *
 * Usage:
 *   ts-node scripts/remove-liquidity.ts <TOKEN_A_MINT> <TOKEN_B_MINT> <LP_AMOUNT_OR_PERCENT> [SLIPPAGE_PERCENT]
 *
 * Example:
 *   ts-node scripts/remove-liquidity.ts EPj... So1... 50% 1.0
 *   ts-node scripts/remove-liquidity.ts EPj... So1... 1000 1.0
 */

import { PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from "@solana/spl-token";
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

  if (args.length < 3) {
    console.error("❌ Error: Missing required arguments");
    console.log("\nUsage:");
    console.log(
      "  ts-node scripts/remove-liquidity.ts <TOKEN_A_MINT> <TOKEN_B_MINT> <LP_AMOUNT_OR_PERCENT> [SLIPPAGE_PERCENT]"
    );
    console.log("\nExample:");
    console.log("  ts-node scripts/remove-liquidity.ts EPj... So1... 50% 1.0");
    console.log("  ts-node scripts/remove-liquidity.ts EPj... So1... 1000 1.0");
    console.log("\nArguments:");
    console.log("  LP_AMOUNT_OR_PERCENT: e.g., '100' or '50%'");
    console.log("  SLIPPAGE_PERCENT: Default is 1.0 (1%)");
    process.exit(1);
  }

  const tokenAMint = new PublicKey(args[0]);
  const tokenBMint = new PublicKey(args[1]);
  const lpAmountArg = args[2];
  const slippagePercent = args[3] ? parseFloat(args[3]) : 1.0;

  console.log("💸 Removing Liquidity");
  console.log("=====================\n");
  console.log(`Token A: ${tokenAMint.toBase58()}`);
  console.log(`Token B: ${tokenBMint.toBase58()}\n`);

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

    // Get user accounts
    const userLpAccount = await getAssociatedTokenAddress(
      lpMintPda,
      provider.wallet.publicKey
    );
    const userTokenA = await getAssociatedTokenAddress(
      tokenAMint,
      provider.wallet.publicKey
    );
    const userTokenB = await getAssociatedTokenAddress(
      tokenBMint,
      provider.wallet.publicKey
    );

    // Get LP balance
    const lpBalance = await getTokenBalance(provider.connection, userLpAccount);

    if (lpBalance === 0n) {
      console.error("❌ No LP tokens to remove");
      process.exit(1);
    }

    // Calculate LP amount to remove
    let lpAmount: bigint;
    if (lpAmountArg.endsWith("%")) {
      const percent = parseFloat(lpAmountArg.slice(0, -1));
      lpAmount = (lpBalance * BigInt(Math.floor(percent * 100))) / 10000n;
    } else {
      const DECIMALS = 9;
      lpAmount = BigInt(
        Math.floor(parseFloat(lpAmountArg) * Math.pow(10, DECIMALS))
      );
    }

    if (lpAmount > lpBalance) {
      console.error("❌ Insufficient LP token balance");
      console.log(`   Your balance: ${formatAmount(lpBalance)}`);
      console.log(`   Requested: ${formatAmount(lpAmount)}`);
      process.exit(1);
    }

    // Get pool reserves
    const reserveA = await getTokenBalance(
      provider.connection,
      pool.tokenAAccount
    );
    const reserveB = await getTokenBalance(
      provider.connection,
      pool.tokenBAccount
    );

    // Get LP total supply (fetch from mint)
    const lpMintInfo = await provider.connection.getTokenSupply(lpMintPda);
    const lpSupply = BigInt(lpMintInfo.value.amount);

    // Calculate expected amounts
    const expectedA = (lpAmount * reserveA) / lpSupply;
    const expectedB = (lpAmount * reserveB) / lpSupply;

    const slippageFactor = 1 - slippagePercent / 100;
    const minAmountA = BigInt(Math.floor(Number(expectedA) * slippageFactor));
    const minAmountB = BigInt(Math.floor(Number(expectedB) * slippageFactor));

    console.log("📊 Removal Details:");
    console.log(`   LP Tokens: ${formatAmount(lpAmount)} (${((Number(lpAmount) / Number(lpBalance)) * 100).toFixed(2)}% of your balance)`);
    console.log(`   Expected Token A: ${formatAmount(expectedA)}`);
    console.log(`   Expected Token B: ${formatAmount(expectedB)}`);
    console.log(`   Slippage: ${slippagePercent}%\n`);

    console.log("🚀 Removing liquidity...\n");

    const tx = await program.methods
      .removeLiquidity(
        new anchor.BN(lpAmount.toString()),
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
        user: provider.wallet.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

    await confirmTransaction(provider.connection, tx);

    // Show results
    const newLpBalance = await getTokenBalance(
      provider.connection,
      userLpAccount
    );

    console.log("✅ Liquidity removed successfully!\n");
    console.log("📊 Results:");
    console.log(`   LP Tokens Burned: ${formatAmount(lpBalance - newLpBalance)}`);
    console.log(`   Remaining LP: ${formatAmount(newLpBalance)}`);

  } catch (error) {
    console.error("❌ Error removing liquidity:", error);
    throw error;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
