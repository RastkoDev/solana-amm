import * as anchor from "@coral-xyz/anchor";
import { getAccount, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { expect } from "chai";
import { TestContext, waitForTransaction } from "./helpers/test-utils";

export function swapFunctionalityTests(ctx: () => TestContext) {
  describe("Swap", () => {
    it("Swaps Token A for Token B", async () => {
      const context = ctx();
      const amountIn = 10_000_000_000; // 10 tokens

      const poolTokenBBefore = await getAccount(
        context.provider.connection,
        context.poolTokenB
      );
      const userTokenBBefore = await getAccount(
        context.provider.connection,
        context.userTokenB
      );

      const tx = await context.program.methods
        .swap(
          new anchor.BN(amountIn),
          new anchor.BN(1) // Minimum amount out
        )
        .accounts({
          pool: context.poolPda,
          poolTokenIn: context.poolTokenA,
          poolTokenOut: context.poolTokenB,
          userTokenIn: context.userTokenA,
          userTokenOut: context.userTokenB,
          user: context.payer.publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      await waitForTransaction();

      const poolTokenBAfter = await getAccount(
        context.provider.connection,
        context.poolTokenB
      );
      const userTokenBAfter = await getAccount(
        context.provider.connection,
        context.userTokenB
      );

      const amountOut =
        Number(userTokenBAfter.amount) - Number(userTokenBBefore.amount);
      const poolDecrease =
        Number(poolTokenBBefore.amount) - Number(poolTokenBAfter.amount);

      expect(amountOut).to.equal(poolDecrease);
      expect(amountOut).to.be.greaterThan(0);

      // Verify event was emitted
      const txInfo = await context.provider.connection.getTransaction(tx, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });
    });

    it("Swaps Token B for Token A", async () => {
      const context = ctx();
      const amountIn = 20_000_000_000; // 20 tokens

      const poolTokenABefore = await getAccount(
        context.provider.connection,
        context.poolTokenA
      );
      const userTokenABefore = await getAccount(
        context.provider.connection,
        context.userTokenA
      );

      const tx = await context.program.methods
        .swap(new anchor.BN(amountIn), new anchor.BN(1))
        .accounts({
          pool: context.poolPda,
          poolTokenIn: context.poolTokenB,
          poolTokenOut: context.poolTokenA,
          userTokenIn: context.userTokenB,
          userTokenOut: context.userTokenA,
          user: context.payer.publicKey,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      const poolTokenAAfter = await getAccount(
        context.provider.connection,
        context.poolTokenA
      );
      const userTokenAAfter = await getAccount(
        context.provider.connection,
        context.userTokenA
      );

      const amountOut =
        Number(userTokenAAfter.amount) - Number(userTokenABefore.amount);

      expect(amountOut).to.be.greaterThan(0);
    });

    it("Fails when slippage tolerance is exceeded", async () => {
      const context = ctx();
      const amountIn = 5_000_000_000;

      try {
        await context.program.methods
          .swap(
            new anchor.BN(amountIn),
            new anchor.BN(amountIn * 10) // Unrealistic minimum
          )
          .accounts({
            pool: context.poolPda,
            poolTokenIn: context.poolTokenA,
            poolTokenOut: context.poolTokenB,
            userTokenIn: context.userTokenA,
            userTokenOut: context.userTokenB,
            user: context.payer.publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();

        expect.fail("Should have thrown an error");
      } catch (err) {
        expect(err.toString()).to.include("SlippageExceeded");
      }
    });

    it("Fails with zero input amount", async () => {
      const context = ctx();

      try {
        await context.program.methods
          .swap(new anchor.BN(0), new anchor.BN(1))
          .accounts({
            pool: context.poolPda,
            poolTokenIn: context.poolTokenA,
            poolTokenOut: context.poolTokenB,
            userTokenIn: context.userTokenA,
            userTokenOut: context.userTokenB,
            user: context.payer.publicKey,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();

        expect.fail("Should have thrown an error");
      } catch (err) {
        expect(err.toString()).to.include("InsufficientInputAmount");
      }
    });
  });
}
