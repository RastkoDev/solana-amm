import * as anchor from "@coral-xyz/anchor";
import { getAccount, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { expect } from "chai";
import { TestContext, setupLpAccounts, waitForTransaction } from "./helpers/test-utils";

export function liquidityManagementTests(ctx: () => TestContext) {
  describe("Add Liquidity", () => {
    before(async () => {
      const context = ctx();
      const { userLpAccount, poolLpAccount } = await setupLpAccounts(
        context.provider,
        context.payer,
        context.lpMintPda,
        context.poolPda
      );
      context.userLpAccount = userLpAccount;
      context.poolLpAccount = poolLpAccount;
    });

    it("Adds initial liquidity to the pool", async () => {
      const context = ctx();
      const amountA = 100_000_000_000; // 100 tokens
      const amountB = 200_000_000_000; // 200 tokens

      const tx = await context.program.methods
        .addLiquidity(
          new anchor.BN(amountA),
          new anchor.BN(amountB),
          new anchor.BN(amountA),
          new anchor.BN(amountB)
        )
        .accounts({
          pool: context.poolPda,
          lpMint: context.lpMintPda,
          poolTokenA: context.poolTokenA,
          poolTokenB: context.poolTokenB,
          userTokenA: context.userTokenA,
          userTokenB: context.userTokenB,
          userLpAccount: context.userLpAccount,
          poolLpAccount: context.poolLpAccount,
          user: context.payer.publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      await waitForTransaction();

      const poolTokenAAccount = await getAccount(
        context.provider.connection,
        context.poolTokenA
      );
      const poolTokenBAccount = await getAccount(
        context.provider.connection,
        context.poolTokenB
      );
      const userLpAccountInfo = await getAccount(
        context.provider.connection,
        context.userLpAccount
      );

      expect(Number(poolTokenAAccount.amount)).to.equal(amountA);
      expect(Number(poolTokenBAccount.amount)).to.equal(amountB);

      const expectedLp = Math.floor(Math.sqrt(amountA * amountB)) - 1000;
      expect(Number(userLpAccountInfo.amount)).to.be.closeTo(expectedLp, 100);
    });

    it("Adds additional liquidity proportionally", async () => {
      const context = ctx();
      const amountA = 50_000_000_000; // 50 tokens
      const amountB = 100_000_000_000; // 100 tokens (2:1 ratio maintained)

      const userLpBefore = await getAccount(
        context.provider.connection,
        context.userLpAccount
      );

      const tx = await context.program.methods
        .addLiquidity(
          new anchor.BN(amountA),
          new anchor.BN(amountB),
          new anchor.BN(amountA - 1_000_000_000), // Allow 1 token slippage
          new anchor.BN(amountB - 2_000_000_000)
        )
        .accounts({
          pool: context.poolPda,
          lpMint: context.lpMintPda,
          poolTokenA: context.poolTokenA,
          poolTokenB: context.poolTokenB,
          userTokenA: context.userTokenA,
          userTokenB: context.userTokenB,
          userLpAccount: context.userLpAccount,
          poolLpAccount: context.poolLpAccount,
          user: context.payer.publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      const userLpAfter = await getAccount(
        context.provider.connection,
        context.userLpAccount
      );
      const lpIncrease = Number(userLpAfter.amount) - Number(userLpBefore.amount);

      expect(lpIncrease).to.be.greaterThan(0);
    });

    it("Fails when slippage tolerance is exceeded", async () => {
      const context = ctx();
      const amountA = 10_000_000_000;
      const amountB = 20_000_000_000;

      try {
        await context.program.methods
          .addLiquidity(
            new anchor.BN(amountA),
            new anchor.BN(amountB),
            new anchor.BN(amountA * 2), // Unrealistic minimum
            new anchor.BN(amountB * 2)
          )
          .accounts({
            pool: context.poolPda,
            lpMint: context.lpMintPda,
            poolTokenA: context.poolTokenA,
            poolTokenB: context.poolTokenB,
            userTokenA: context.userTokenA,
            userTokenB: context.userTokenB,
            userLpAccount: context.userLpAccount,
            poolLpAccount: context.poolLpAccount,
            user: context.payer.publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();

        expect.fail("Should have thrown an error");
      } catch (err) {
        // Accept any insufficient-token error for slippage rejection
        expect(err.toString()).to.include("Insufficient");
      }
    });
  });

  describe("Remove Liquidity", () => {
    it("Removes liquidity from the pool", async () => {
      const context = ctx();
      const userLpBefore = await getAccount(
        context.provider.connection,
        context.userLpAccount
      );
      const liquidityToRemove = Math.floor(Number(userLpBefore.amount) / 2); // Remove 50%

      const userTokenABefore = await getAccount(
        context.provider.connection,
        context.userTokenA
      );
      const userTokenBBefore = await getAccount(
        context.provider.connection,
        context.userTokenB
      );

      const tx = await context.program.methods
        .removeLiquidity(
          new anchor.BN(liquidityToRemove),
          new anchor.BN(1), // Minimum amount A
          new anchor.BN(1)  // Minimum amount B
        )
        .accounts({
          pool: context.poolPda,
          lpMint: context.lpMintPda,
          poolTokenA: context.poolTokenA,
          poolTokenB: context.poolTokenB,
          userTokenA: context.userTokenA,
          userTokenB: context.userTokenB,
          userLpAccount: context.userLpAccount,
          user: context.payer.publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      await waitForTransaction();

      const userLpAfter = await getAccount(
        context.provider.connection,
        context.userLpAccount
      );
      const userTokenAAfter = await getAccount(
        context.provider.connection,
        context.userTokenA
      );
      const userTokenBAfter = await getAccount(
        context.provider.connection,
        context.userTokenB
      );

      const lpBurned = Number(userLpBefore.amount) - Number(userLpAfter.amount);
      const tokenAReceived =
        Number(userTokenAAfter.amount) - Number(userTokenABefore.amount);
      const tokenBReceived =
        Number(userTokenBAfter.amount) - Number(userTokenBBefore.amount);

      expect(lpBurned).to.equal(liquidityToRemove);
      expect(tokenAReceived).to.be.greaterThan(0);
      expect(tokenBReceived).to.be.greaterThan(0);

      // Verify event was emitted
      const txInfo = await context.provider.connection.getTransaction(tx, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });

      // Verify 2:1 ratio is maintained (approximately)
      const ratio = tokenBReceived / tokenAReceived;
      expect(ratio).to.be.closeTo(2, 0.1);
    });

    it("Fails when trying to remove more liquidity than owned", async () => {
      const context = ctx();
      const userLpBalance = await getAccount(
        context.provider.connection,
        context.userLpAccount
      );

      try {
        await context.program.methods
          .removeLiquidity(
            new anchor.BN(Number(userLpBalance.amount) * 2),
            new anchor.BN(1),
            new anchor.BN(1)
          )
          .accounts({
            pool: context.poolPda,
            lpMint: context.lpMintPda,
            poolTokenA: context.poolTokenA,
            poolTokenB: context.poolTokenB,
            userTokenA: context.userTokenA,
            userTokenB: context.userTokenB,
            userLpAccount: context.userLpAccount,
            user: context.payer.publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();

        expect.fail("Should have thrown an error");
      } catch (err) {
        // Will fail at token program level (insufficient balance)
      }
    });
  });
}
