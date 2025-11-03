/**
 * Swap tokens in a pool
 *
 * Usage:
 *   ts-node scripts/swap.ts <TOKEN_IN_MINT> <TOKEN_OUT_MINT> <AMOUNT_IN> [SLIPPAGE_PERCENT]
 *
 * Example:
 *   ts-node scripts/swap.ts EPj... So1... 10 0.5
 */

import { PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from "@solana/spl-token";
import {
  getProgram,
  derivePoolAddresses,
  confirmTransaction,
  formatAmount,
  getTokenBalance,
  calculateSwapOutput,
  calculatePriceImpact,
} from "./utils";
import * as anchor from "@coral-xyz/anchor";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 3) {
    console.error("❌ Error: Missing required arguments");
    console.log("\nUsage:");
    console.log(
      "  ts-node scripts/swap.ts <TOKEN_IN_MINT> <TOKEN_OUT_MINT> <AMOUNT_IN> [SLIPPAGE_PERCENT]"
    );
    console.log("\nExample:");
    console.log("  ts-node scripts/swap.ts EPj... So1... 10 0.5");
    console.log("\nArguments:");
    console.log("  SLIPPAGE_PERCENT: Default is 0.5 (0.5%)");
    process.exit(1);
  }

  const tokenInMint = new PublicKey(args[0]);
  const tokenOutMint = new PublicKey(args[1]);
  const amountIn = parseFloat(args[2]);
  const slippagePercent = args[3] ? parseFloat(args[3]) : 0.5;

  const DECIMALS = 9;
  const amountInLamports = BigInt(Math.floor(amountIn * Math.pow(10, DECIMALS)));

  console.log("🔄 Token Swap");
  console.log("=============\n");
  console.log(`Token In:  ${tokenInMint.toBase58()}`);
  console.log(`Token Out: ${tokenOutMint.toBase58()}`);
  console.log(`Amount In: ${amountIn}`);
  console.log(`Slippage:  ${slippagePercent}%\n`);

  const program = await getProgram();
  const provider = program.provider as any;

  // Determine pool token order
  const [tokenAMint, tokenBMint] =
    tokenInMint.toBuffer().compare(tokenOutMint.toBuffer()) < 0
      ? [tokenInMint, tokenOutMint]
      : [tokenOutMint, tokenInMint];

  const isAtoB = tokenInMint.equals(tokenAMint);

  // Derive addresses
  const { poolPda } = derivePoolAddresses(
    program.programId,
    tokenAMint,
    tokenBMint
  );

  try {
    // Fetch pool
    const pool = await program.account.pool.fetch(poolPda);

    const poolTokenIn = isAtoB ? pool.tokenAAccount : pool.tokenBAccount;
    const poolTokenOut = isAtoB ? pool.tokenBAccount : pool.tokenAAccount;

    // Get reserves
    const reserveIn = await getTokenBalance(provider.connection, poolTokenIn);
    const reserveOut = await getTokenBalance(provider.connection, poolTokenOut);

    // Calculate expected output
    const expectedOut = calculateSwapOutput(
      amountInLamports,
      reserveIn,
      reserveOut
    );

    const slippageFactor = 1 - slippagePercent / 100;
    const minAmountOut = BigInt(
      Math.floor(Number(expectedOut) * slippageFactor)
    );

    // Calculate price impact
    const priceImpact = calculatePriceImpact(
      amountInLamports,
      reserveIn,
      reserveOut
    );

    // Get user token accounts
    const userTokenIn = await getAssociatedTokenAddress(
      tokenInMint,
      provider.wallet.publicKey
    );
    const userTokenOut = await getAssociatedTokenAddress(
      tokenOutMint,
      provider.wallet.publicKey
    );

    // Check balance
    const balanceIn = await getTokenBalance(provider.connection, userTokenIn);
    if (balanceIn < amountInLamports) {
      console.error("❌ Insufficient token balance");
      process.exit(1);
    }

    console.log("📊 Swap Details:");
    console.log(`   Reserve In:  ${formatAmount(reserveIn)}`);
    console.log(`   Reserve Out: ${formatAmount(reserveOut)}`);
    console.log(`   Expected Out: ${formatAmount(expectedOut)}`);
    console.log(`   Min Out (with slippage): ${formatAmount(minAmountOut)}`);
    console.log(`   Price Impact: ${priceImpact.toFixed(4)}%`);
    console.log(`   Fee (0.3%): ${formatAmount(amountInLamports * 3n / 1000n)}\n`);

    if (Math.abs(priceImpact) > 5) {
      console.log("⚠️  WARNING: High price impact detected!");
      console.log("   Consider reducing the swap amount.\n");
    }

    const balanceOut = await getTokenBalance(provider.connection, userTokenOut);

    console.log("🚀 Executing swap...\n");

    const tx = await program.methods
      .swap(
        new anchor.BN(amountInLamports.toString()),
        new anchor.BN(minAmountOut.toString())
      )
      .accounts({
        pool: poolPda,
        poolTokenIn: poolTokenIn,
        poolTokenOut: poolTokenOut,
        userTokenIn: userTokenIn,
        userTokenOut: userTokenOut,
        user: provider.wallet.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();

    await confirmTransaction(provider.connection, tx);

    // Show results
    const newBalanceIn = await getTokenBalance(provider.connection, userTokenIn);
    const newBalanceOut = await getTokenBalance(
      provider.connection,
      userTokenOut
    );

    const actualOut = newBalanceOut - balanceOut;

    console.log("✅ Swap executed successfully!\n");
    console.log("📊 Results:");
    console.log(`   Spent: ${formatAmount(balanceIn - newBalanceIn)}`);
    console.log(`   Received: ${formatAmount(actualOut)}`);
    console.log(`   Effective Price: ${(Number(actualOut) / Number(amountInLamports)).toFixed(6)}`);

  } catch (error) {
    console.error("❌ Error executing swap:", error);
    throw error;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
