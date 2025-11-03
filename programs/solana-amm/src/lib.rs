#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer, MintTo, Burn};

declare_id!("CidTPS8bZmPexFn1r4JwbtmZ8g51JSY8VaxvA94zYbfC");

/// Fee denominator (0.3% = 3/1000)
pub const FEE_NUMERATOR: u64 = 3;
pub const FEE_DENOMINATOR: u64 = 1000;

pub const MINIMUM_LIQUIDITY: u64 = 1000;

#[program]
pub mod solana_amm {
    use super::*;

    pub fn initialize_pool(ctx: Context<InitializePool>) -> Result<()> {
        let pool = &mut ctx.accounts.pool;

        require!(ctx.accounts.token_a_mint.key() != ctx.accounts.token_b_mint.key(), AmmError::SameTokenPair);

        pool.token_a_mint = ctx.accounts.token_a_mint.key();
        pool.token_b_mint = ctx.accounts.token_b_mint.key();
        pool.token_a_account = ctx.accounts.pool_token_a.key();
        pool.token_b_account = ctx.accounts.pool_token_b.key();
        pool.lp_mint = ctx.accounts.lp_mint.key();
        pool.bump = ctx.bumps.pool;
        pool.lp_mint_bump = ctx.bumps.lp_mint;

        emit!(PoolCreated {
            pool: ctx.accounts.pool.key(),
            token_a_mint: ctx.accounts.token_a_mint.key(),
            token_b_mint: ctx.accounts.token_b_mint.key(),
            lp_mint: ctx.accounts.lp_mint.key(),
        });

        Ok(())
    }

    pub fn add_liquidity(
        ctx: Context<AddLiquidity>,
        amount_a_desired: u64,
        amount_b_desired: u64,
        amount_a_min: u64,
        amount_b_min: u64,
    ) -> Result<()> {
        let pool = &ctx.accounts.pool;

        let reserve_a = ctx.accounts.pool_token_a.amount;
        let reserve_b = ctx.accounts.pool_token_b.amount;

        let (amount_a, amount_b) = if reserve_a == 0 && reserve_b == 0 {
            (amount_a_desired, amount_b_desired)
        } else {
            let amount_b_optimal = calculate_optimal_amount(
                amount_a_desired,
                reserve_a,
                reserve_b,
            )?;

            if amount_b_optimal <= amount_b_desired {
                require!(amount_b_optimal >= amount_b_min, AmmError::InsufficientBAmount);
                (amount_a_desired, amount_b_optimal)
            } else {
                let amount_a_optimal = calculate_optimal_amount(
                    amount_b_desired,
                    reserve_b,
                    reserve_a,
                )?;
                require!(amount_a_optimal <= amount_a_desired, AmmError::InsufficientAAmount);
                require!(amount_a_optimal >= amount_a_min, AmmError::InsufficientAAmount);
                (amount_a_optimal, amount_b_desired)
            }
        };

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.user_token_a.to_account_info(),
                    to: ctx.accounts.pool_token_a.to_account_info(),
                    authority: ctx.accounts.user.to_account_info(),
                },
            ),
            amount_a,
        )?;

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.user_token_b.to_account_info(),
                    to: ctx.accounts.pool_token_b.to_account_info(),
                    authority: ctx.accounts.user.to_account_info(),
                },
            ),
            amount_b,
        )?;

        let lp_supply = ctx.accounts.lp_mint.supply;
        let liquidity = if lp_supply == 0 {
            let product = (amount_a as u128)
                .checked_mul(amount_b as u128)
                .ok_or(AmmError::InsufficientLiquidityMinted)?;

            let initial_liquidity_u128 = sqrt_u128(product);
            require!(initial_liquidity_u128 > (MINIMUM_LIQUIDITY as u128), AmmError::InsufficientLiquidityMinted);

            let pool_seeds = &[
                b"pool",
                pool.token_a_mint.as_ref(),
                pool.token_b_mint.as_ref(),
                &[pool.bump],
            ];
            let signer = &[&pool_seeds[..]];

            token::mint_to(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.to_account_info(),
                    MintTo {
                        mint: ctx.accounts.lp_mint.to_account_info(),
                        to: ctx.accounts.pool_lp_account.to_account_info(),
                        authority: pool.to_account_info(),
                    },
                    signer,
                ),
                MINIMUM_LIQUIDITY,
            )?;

            let user_liquidity_u128 = initial_liquidity_u128
                .checked_sub(MINIMUM_LIQUIDITY as u128)
                .ok_or(AmmError::InsufficientLiquidityMinted)?;

            require!(user_liquidity_u128 <= (u64::MAX as u128), AmmError::InsufficientLiquidityMinted);

            user_liquidity_u128 as u64
        } else {
            let liquidity_a_u128 = (amount_a as u128)
                .checked_mul(lp_supply as u128)
                .ok_or(AmmError::InsufficientLiquidityMinted)?
                .checked_div(reserve_a as u128)
                .ok_or(AmmError::InsufficientLiquidityMinted)?;

            let liquidity_b_u128 = (amount_b as u128)
                .checked_mul(lp_supply as u128)
                .ok_or(AmmError::InsufficientLiquidityMinted)?
                .checked_div(reserve_b as u128)
                .ok_or(AmmError::InsufficientLiquidityMinted)?;

            let min_liquidity_u128 = std::cmp::min(liquidity_a_u128, liquidity_b_u128);
            if min_liquidity_u128 > (u64::MAX as u128) {
                return err!(AmmError::InsufficientLiquidityMinted);
            }

            min_liquidity_u128 as u64
        };

        require!(liquidity > 0, AmmError::InsufficientLiquidityMinted);

        let pool_seeds = &[
            b"pool",
            pool.token_a_mint.as_ref(),
            pool.token_b_mint.as_ref(),
            &[pool.bump],
        ];
        let signer = &[&pool_seeds[..]];

        token::mint_to(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                MintTo {
                    mint: ctx.accounts.lp_mint.to_account_info(),
                    to: ctx.accounts.user_lp_account.to_account_info(),
                    authority: pool.to_account_info(),
                },
                signer,
            ),
            liquidity,
        )?;

        emit!(LiquidityAdded {
            pool: pool.key(),
            user: ctx.accounts.user.key(),
            amount_a,
            amount_b,
            liquidity,
        });

        Ok(())
    }

    pub fn remove_liquidity(
        ctx: Context<RemoveLiquidity>,
        liquidity: u64,
        amount_a_min: u64,
        amount_b_min: u64,
    ) -> Result<()> {
        let pool = &ctx.accounts.pool;

        let reserve_a = ctx.accounts.pool_token_a.amount;
        let reserve_b = ctx.accounts.pool_token_b.amount;
        let lp_supply = ctx.accounts.lp_mint.supply;

        require!(liquidity > 0, AmmError::InsufficientLiquidity);

        let amount_a_u128 = (liquidity as u128)
            .checked_mul(reserve_a as u128)
            .ok_or(AmmError::InsufficientLiquidity)?
            .checked_div(lp_supply as u128)
            .ok_or(AmmError::InsufficientLiquidity)?;

        let amount_b_u128 = (liquidity as u128)
            .checked_mul(reserve_b as u128)
            .ok_or(AmmError::InsufficientLiquidity)?
            .checked_div(lp_supply as u128)
            .ok_or(AmmError::InsufficientLiquidity)?;

        if amount_a_u128 > (u64::MAX as u128) || amount_b_u128 > (u64::MAX as u128) {
            return err!(AmmError::InsufficientLiquidity);
        }

        let amount_a = amount_a_u128 as u64;
        let amount_b = amount_b_u128 as u64;

        require!(amount_a >= amount_a_min, AmmError::InsufficientAAmount);
        require!(amount_b >= amount_b_min, AmmError::InsufficientBAmount);

        token::burn(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Burn {
                    mint: ctx.accounts.lp_mint.to_account_info(),
                    from: ctx.accounts.user_lp_account.to_account_info(),
                    authority: ctx.accounts.user.to_account_info(),
                },
            ),
            liquidity,
        )?;

        let pool_seeds = &[
            b"pool",
            pool.token_a_mint.as_ref(),
            pool.token_b_mint.as_ref(),
            &[pool.bump],
        ];
        let signer = &[&pool_seeds[..]];

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.pool_token_a.to_account_info(),
                    to: ctx.accounts.user_token_a.to_account_info(),
                    authority: pool.to_account_info(),
                },
                signer,
            ),
            amount_a,
        )?;

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.pool_token_b.to_account_info(),
                    to: ctx.accounts.user_token_b.to_account_info(),
                    authority: pool.to_account_info(),
                },
                signer,
            ),
            amount_b,
        )?;

        emit!(LiquidityRemoved {
            pool: pool.key(),
            user: ctx.accounts.user.key(),
            amount_a,
            amount_b,
            liquidity,
        });

        Ok(())
    }

    pub fn swap(
        ctx: Context<SwapContext>,
        amount_in: u64,
        minimum_amount_out: u64,
    ) -> Result<()> {
        let pool = &ctx.accounts.pool;

        require!(amount_in > 0, AmmError::InsufficientInputAmount);

        let reserve_in = ctx.accounts.pool_token_in.amount;
        let reserve_out = ctx.accounts.pool_token_out.amount;

        let is_a_to_b = ctx.accounts.user_token_in.mint == pool.token_a_mint;

        let amount_out = get_amount_out(amount_in, reserve_in, reserve_out)?;
        require!(amount_out >= minimum_amount_out, AmmError::SlippageExceeded);
        require!(amount_out > 0, AmmError::InsufficientOutputAmount);

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.user_token_in.to_account_info(),
                    to: ctx.accounts.pool_token_in.to_account_info(),
                    authority: ctx.accounts.user.to_account_info(),
                },
            ),
            amount_in,
        )?;

        let pool_seeds = &[
            b"pool",
            pool.token_a_mint.as_ref(),
            pool.token_b_mint.as_ref(),
            &[pool.bump],
        ];
        let signer = &[&pool_seeds[..]];

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.pool_token_out.to_account_info(),
                    to: ctx.accounts.user_token_out.to_account_info(),
                    authority: pool.to_account_info(),
                },
                signer,
            ),
            amount_out,
        )?;
        
        emit!(Swap {
            pool: pool.key(),
            user: ctx.accounts.user.key(),
            amount_in,
            amount_out,
            is_a_to_b,
        });

        Ok(())
    }
}

#[account]
pub struct Pool {
    pub token_a_mint: Pubkey,
    pub token_b_mint: Pubkey,
    pub token_a_account: Pubkey,
    pub token_b_account: Pubkey,
    pub lp_mint: Pubkey,
    pub bump: u8,
    pub lp_mint_bump: u8,
}

impl Pool {
    pub const LEN: usize = 8 + 
        32 + // token_a_mint
        32 + // token_b_mint
        32 + // token_a_account
        32 + // token_b_account
        32 + // lp_mint
        1 + // bump
        1; // lp_mint_bump
}

#[derive(Accounts)]
pub struct InitializePool<'info> {
    #[account(
        init,
        payer = payer,
        space = Pool::LEN,
        seeds = [b"pool", token_a_mint.key().as_ref(), token_b_mint.key().as_ref()],
        bump
    )]
    pub pool: Account<'info, Pool>,

    pub token_a_mint: Account<'info, Mint>,
    pub token_b_mint: Account<'info, Mint>,

    #[account(
        init,
        payer = payer,
        seeds = [b"lp_mint", token_a_mint.key().as_ref(), token_b_mint.key().as_ref()],
        bump,
        mint::decimals = 9,
        mint::authority = pool,
    )]
    pub lp_mint: Account<'info, Mint>,

    #[account(
        init,
        payer = payer,
        token::mint = token_a_mint,
        token::authority = pool,
    )]
    pub pool_token_a: Account<'info, TokenAccount>,

    #[account(
        init,
        payer = payer,
        token::mint = token_b_mint,
        token::authority = pool,
    )]
    pub pool_token_b: Account<'info, TokenAccount>,

    #[account(mut)]
    pub payer: Signer<'info>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct AddLiquidity<'info> {
    #[account(
        mut,
        seeds = [b"pool", pool.token_a_mint.as_ref(), pool.token_b_mint.as_ref()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,

    #[account(
        mut,
        seeds = [b"lp_mint", pool.token_a_mint.as_ref(), pool.token_b_mint.as_ref()],
        bump = pool.lp_mint_bump
    )]
    pub lp_mint: Account<'info, Mint>,

    #[account(
        mut,
        constraint = pool_token_a.key() == pool.token_a_account
    )]
    pub pool_token_a: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = pool_token_b.key() == pool.token_b_account
    )]
    pub pool_token_b: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = user_token_a.mint == pool.token_a_mint
    )]
    pub user_token_a: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = user_token_b.mint == pool.token_b_mint
    )]
    pub user_token_b: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = user_lp_account.mint == pool.lp_mint
    )]
    pub user_lp_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = pool_lp_account.mint == pool.lp_mint,
        constraint = pool_lp_account.owner == pool.key()
    )]
    pub pool_lp_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub user: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct RemoveLiquidity<'info> {
    #[account(
        mut,
        seeds = [b"pool", pool.token_a_mint.as_ref(), pool.token_b_mint.as_ref()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,

    #[account(
        mut,
        seeds = [b"lp_mint", pool.token_a_mint.as_ref(), pool.token_b_mint.as_ref()],
        bump = pool.lp_mint_bump
    )]
    pub lp_mint: Account<'info, Mint>,

    #[account(
        mut,
        constraint = pool_token_a.key() == pool.token_a_account
    )]
    pub pool_token_a: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = pool_token_b.key() == pool.token_b_account
    )]
    pub pool_token_b: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = user_token_a.mint == pool.token_a_mint
    )]
    pub user_token_a: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = user_token_b.mint == pool.token_b_mint
    )]
    pub user_token_b: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = user_lp_account.mint == pool.lp_mint
    )]
    pub user_lp_account: Account<'info, TokenAccount>,

    #[account(mut)]
    pub user: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct SwapContext<'info> {
    #[account(
        mut,
        seeds = [b"pool", pool.token_a_mint.as_ref(), pool.token_b_mint.as_ref()],
        bump = pool.bump
    )]
    pub pool: Account<'info, Pool>,

    #[account(
        mut,
        constraint = (pool_token_in.key() == pool.token_a_account) || (pool_token_in.key() == pool.token_b_account)
    )]
    pub pool_token_in: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = (pool_token_out.key() == pool.token_a_account) || (pool_token_out.key() == pool.token_b_account),
        constraint = pool_token_out.key() != pool_token_in.key()
    )]
    pub pool_token_out: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = user_token_in.mint == pool_token_in.mint,
        constraint = user_token_in.owner == user.key()
    )]
    pub user_token_in: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = user_token_out.mint == pool_token_out.mint,
        constraint = user_token_out.owner == user.key()
    )]
    pub user_token_out: Account<'info, TokenAccount>,

    #[account(mut)]
    pub user: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

fn calculate_optimal_amount(
    amount: u64,
    reserve_in: u64,
    reserve_out: u64,
) -> Result<u64> {
    require!(reserve_in > 0 && reserve_out > 0, AmmError::InsufficientLiquidity);

    let numerator = (amount as u128)
        .checked_mul(reserve_out as u128)
        .ok_or(AmmError::InsufficientLiquidity)?;

    let result_u128 = numerator
        .checked_div(reserve_in as u128)
        .ok_or(AmmError::InsufficientLiquidity)?;

    if result_u128 > (u64::MAX as u128) {
        return err!(AmmError::InsufficientLiquidity);
    }

    Ok(result_u128 as u64)
}

fn get_amount_out(
    amount_in: u64,
    reserve_in: u64,
    reserve_out: u64,
) -> Result<u64> {
    require!(amount_in > 0, AmmError::InsufficientInputAmount);
    require!(reserve_in > 0 && reserve_out > 0, AmmError::InsufficientLiquidity);
    let amount_in_with_fee = (amount_in as u128)
        .checked_mul((FEE_DENOMINATOR - FEE_NUMERATOR) as u128)
        .ok_or(AmmError::MathOverflow)?;

    let numerator = amount_in_with_fee
        .checked_mul(reserve_out as u128)
        .ok_or(AmmError::MathOverflow)?;

    let denominator = (reserve_in as u128)
        .checked_mul(FEE_DENOMINATOR as u128)
        .ok_or(AmmError::MathOverflow)?
        .checked_add(amount_in_with_fee)
        .ok_or(AmmError::MathOverflow)?;

    let result = numerator
        .checked_div(denominator)
        .ok_or(AmmError::MathOverflow)?;

    require!(result <= u64::MAX as u128, AmmError::MathOverflow);

    Ok(result as u64)
}

fn sqrt_u128(y: u128) -> u128 {
    if y < 4 {
        if y == 0 {
            return 0;
        }
        return 1;
    }

    let mut z = y;
    let mut x = y / 2 + 1;

    while x < z {
        z = x;
        x = (y / x + x) / 2;
    }

    z
}

#[event]
pub struct PoolCreated {
    pub pool: Pubkey,
    pub token_a_mint: Pubkey,
    pub token_b_mint: Pubkey,
    pub lp_mint: Pubkey,
}

#[event]
pub struct LiquidityAdded {
    pub pool: Pubkey,
    pub user: Pubkey,
    pub amount_a: u64,
    pub amount_b: u64,
    pub liquidity: u64,
}

#[event]
pub struct LiquidityRemoved {
    pub pool: Pubkey,
    pub user: Pubkey,
    pub amount_a: u64,
    pub amount_b: u64,
    pub liquidity: u64,
}

#[event]
pub struct Swap {
    pub pool: Pubkey,
    pub user: Pubkey,
    pub amount_in: u64,
    pub amount_out: u64,
    pub is_a_to_b: bool,
}

#[error_code]
pub enum AmmError {
    #[msg("Insufficient token A amount")]
    InsufficientAAmount,

    #[msg("Insufficient token B amount")]
    InsufficientBAmount,

    #[msg("Insufficient liquidity")]
    InsufficientLiquidity,

    #[msg("Insufficient liquidity minted")]
    InsufficientLiquidityMinted,

    #[msg("Insufficient input amount")]
    InsufficientInputAmount,

    #[msg("Insufficient output amount")]
    InsufficientOutputAmount,

    #[msg("Slippage tolerance exceeded")]
    SlippageExceeded,

    #[msg("Both token mints must be different for a pool")]
    SameTokenPair,

    #[msg("Math overflow or invalid arithmetic operation")]
    MathOverflow,
}
