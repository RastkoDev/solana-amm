#!/bin/bash
echo "🔨 Building Solana AMM..."
cd /home/rale11420/Projects/solana-amm
cargo build-sbf --manifest-path programs/solana-amm/Cargo.toml --features idl-build 2>&1 | grep -E "(Compiling|Finished|error)" | tail -20
