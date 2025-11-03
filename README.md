# Solana AMM - Uniswap V2 Style

A professional implementation of a Uniswap V2-style Automated Market Maker (AMM) on Solana using the Anchor framework.

## Features

- **Constant Product Formula**: Implements the `x * y = k` invariant for fair and predictable pricing
- **0.3% Trading Fee**: Industry-standard fee structure, same as Uniswap V2
- **Liquidity Provider Tokens**: LP tokens representing pool ownership
- **Slippage Protection**: Configurable minimum output amounts for all operations
- **Minimum Liquidity Lock**: First 1000 LP tokens locked forever to prevent manipulation
- **Comprehensive Testing**: Full test suite covering all edge cases
- **Production-Ready Scripts**: CLI tools for all pool interactions

## Architecture

### Core Components

1. **Pool Account**: Stores pool state and token pair information
2. **LP Token Mint**: SPL token representing pool ownership
3. **Pool Token Accounts**: Hold the actual token reserves
4. **Instructions**:
   - `initialize_pool`: Create a new liquidity pool
   - `add_liquidity`: Add tokens and receive LP tokens
   - `remove_liquidity`: Burn LP tokens and receive underlying tokens
   - `swap`: Exchange tokens using the constant product formula

### Mathematical Model

**Swap Calculation** (with 0.3% fee):
```
amountOut = (amountIn * 997 * reserveOut) / (reserveIn * 1000 + amountIn * 997)
```

**LP Token Minting**:
- First deposit: `LP = sqrt(amountA * amountB) - MINIMUM_LIQUIDITY`
- Subsequent deposits: `LP = min(amountA * lpSupply / reserveA, amountB * lpSupply / reserveB)`

**Liquidity Removal**:
```
amountA = liquidity * reserveA / lpSupply
amountB = liquidity * reserveB / lpSupply
```

## Installation

### Prerequisites

- Rust 1.75.0 or higher
- Solana CLI 1.17.0 or higher
- Anchor CLI 0.29.0 or higher
- Node.js 16+ and Yarn

### Setup

```bash
# Clone the repository
git clone <repository-url>
cd solana-amm

# Install dependencies
yarn install

# Build the program
anchor build

# Run tests
anchor test
```

## Usage

### 1. Deploy the Program

```bash
# Configure Solana CLI for your target network
solana config set --url https://api.devnet.solana.com

# Airdrop SOL for testing (devnet only)
solana airdrop 2

# Deploy
anchor deploy
```

### 2. Create a Pool

```bash
ts-node scripts/create-pool.ts <TOKEN_A_MINT> <TOKEN_B_MINT>
```

Example:
```bash
ts-node scripts/create-pool.ts EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v So11111111111111111111111111111111111111112
```

### 3. Add Liquidity

```bash
ts-node scripts/add-liquidity.ts <TOKEN_A_MINT> <TOKEN_B_MINT> <AMOUNT_A> <AMOUNT_B> [SLIPPAGE_%]
```

Example:
```bash
# Add 100 Token A and 200 Token B with 1% slippage tolerance
ts-node scripts/add-liquidity.ts EPj... So1... 100 200 1.0
```

### 4. Swap Tokens

```bash
ts-node scripts/swap.ts <TOKEN_IN_MINT> <TOKEN_OUT_MINT> <AMOUNT_IN> [SLIPPAGE_%]
```

Example:
```bash
# Swap 10 tokens with 0.5% slippage tolerance
ts-node scripts/swap.ts EPj... So1... 10 0.5
```

### 5. Remove Liquidity

```bash
ts-node scripts/remove-liquidity.ts <TOKEN_A_MINT> <TOKEN_B_MINT> <LP_AMOUNT_OR_PERCENT> [SLIPPAGE_%]
```

Examples:
```bash
# Remove 50% of your liquidity
ts-node scripts/remove-liquidity.ts EPj... So1... 50% 1.0

# Remove specific amount of LP tokens
ts-node scripts/remove-liquidity.ts EPj... So1... 1000 1.0
```

### 6. View Pool Information

```bash
ts-node scripts/get-pool-info.ts <TOKEN_A_MINT> <TOKEN_B_MINT>
```

## Testing

The test suite covers:

- ✅ Pool initialization
- ✅ Initial liquidity provision
- ✅ Subsequent liquidity provision with correct ratios
- ✅ Token swaps in both directions
- ✅ Liquidity removal
- ✅ Slippage protection
- ✅ Fee calculation verification
- ✅ Constant product formula maintenance
- ✅ Edge cases and error handling

Run tests:
```bash
anchor test
```

Run with detailed logs:
```bash
anchor test -- --features "test-bpf"
```

## Security Considerations

### Implemented Safeguards

1. **Slippage Protection**: All operations accept minimum output amounts
2. **Overflow Protection**: Uses checked arithmetic throughout
3. **Account Validation**: Strict account ownership and type checks
4. **Minimum Liquidity Lock**: Prevents pool manipulation and division by zero
5. **PDA Derivation**: Deterministic pool addresses prevent unauthorized access
6. **Reentrancy Protection**: Anchor's security model prevents reentrancy attacks

### Best Practices for Users

- Always set reasonable slippage tolerances
- Verify pool addresses before interacting
- Start with small amounts for new pools
- Monitor price impact for large trades
- Keep private keys secure

## Program Structure

```
solana-amm/
├── programs/
│   └── solana-amm/
│       ├── Cargo.toml
│       └── src/
│           └── lib.rs              # Main program logic
├── scripts/
│   ├── utils.ts                    # Shared utilities
│   ├── create-pool.ts              # Pool creation script
│   ├── add-liquidity.ts            # Add liquidity script
│   ├── remove-liquidity.ts         # Remove liquidity script
│   ├── swap.ts                     # Token swap script
│   └── get-pool-info.ts            # Pool information viewer
├── tests/
│   └── solana-amm.ts               # Comprehensive test suite
├── Anchor.toml                     # Anchor configuration
├── Cargo.toml                      # Workspace configuration
└── README.md                       # This file
```

## API Reference

### Instructions

#### `initialize_pool`

Creates a new liquidity pool for a token pair.

**Accounts**:
- `pool`: Pool PDA account (initialized)
- `token_a_mint`: Token A mint
- `token_b_mint`: Token B mint
- `lp_mint`: LP token mint (initialized)
- `pool_token_a`: Pool's Token A account (initialized)
- `pool_token_b`: Pool's Token B account (initialized)
- `payer`: Transaction fee payer

#### `add_liquidity`

Add liquidity to the pool and receive LP tokens.

**Parameters**:
- `amount_a_desired`: Desired amount of Token A
- `amount_b_desired`: Desired amount of Token B
- `amount_a_min`: Minimum acceptable amount of Token A
- `amount_b_min`: Minimum acceptable amount of Token B

**Accounts**:
- `pool`: Pool account
- `lp_mint`: LP token mint
- `pool_token_a`, `pool_token_b`: Pool reserves
- `user_token_a`, `user_token_b`: User token accounts
- `user_lp_account`: User's LP token account
- `user`: Transaction signer

#### `remove_liquidity`

Burn LP tokens and withdraw underlying tokens.

**Parameters**:
- `liquidity`: Amount of LP tokens to burn
- `amount_a_min`: Minimum amount of Token A to receive
- `amount_b_min`: Minimum amount of Token B to receive

**Accounts**: Similar to `add_liquidity`

#### `swap`

Swap one token for another.

**Parameters**:
- `amount_in`: Input token amount
- `minimum_amount_out`: Minimum acceptable output amount

**Accounts**:
- `pool`: Pool account
- `pool_token_in`, `pool_token_out`: Pool reserves
- `user_token_in`, `user_token_out`: User token accounts
- `user`: Transaction signer

## Error Codes

| Code | Name | Description |
|------|------|-------------|
| 6000 | `InsufficientAAmount` | Insufficient Token A amount |
| 6001 | `InsufficientBAmount` | Insufficient Token B amount |
| 6002 | `InsufficientLiquidity` | Insufficient liquidity in pool |
| 6003 | `InsufficientLiquidityMinted` | Insufficient LP tokens minted |
| 6004 | `InsufficientInputAmount` | Input amount too low |
| 6005 | `InsufficientOutputAmount` | Output amount too low |
| 6006 | `SlippageExceeded` | Slippage tolerance exceeded |

## Performance Characteristics

- **Compute Units**: ~100k-200k per transaction
- **Account Size**:
  - Pool: 170 bytes
  - LP Mint: Standard SPL token mint
- **Transaction Size**: Typically under 1232 bytes
- **Finality**: ~13 seconds on mainnet (confirmed)

## Comparison with Uniswap V2

| Feature | Uniswap V2 (Ethereum) | This Implementation (Solana) |
|---------|----------------------|------------------------------|
| Formula | x * y = k | x * y = k ✓ |
| Fee | 0.3% | 0.3% ✓ |
| Min Liquidity | 1000 wei locked | 1000 lamports locked ✓ |
| LP Tokens | ERC20 | SPL Token ✓ |
| Gas Cost | ~100k-300k gas | ~100k-200k CU ✓ |
| Finality | ~13 seconds | ~13 seconds ✓ |

## Contributing

Contributions are welcome! Please ensure:

1. All tests pass: `anchor test`
2. Code is formatted: `cargo fmt`
3. No clippy warnings: `cargo clippy`
4. Documentation is updated

## License

MIT License - see LICENSE file for details

## Disclaimer

This software is provided "as is", without warranty of any kind. Use at your own risk. Always audit smart contracts before deploying to mainnet with real funds.

## Support

For issues, questions, or contributions:
- Open an issue on GitHub
- Review the test suite for usage examples
- Check the scripts directory for implementation references

---

Built with ❤️ using Anchor Framework
