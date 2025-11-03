.PHONY: help build test deploy clean install lint format

help:
	@echo "Solana AMM - Available Commands"
	@echo "================================"
	@echo ""
	@echo "  make install    - Install dependencies"
	@echo "  make build      - Build the program"
	@echo "  make test       - Run tests"
	@echo "  make deploy     - Deploy to configured network"
	@echo "  make clean      - Clean build artifacts"
	@echo "  make lint       - Run linter"
	@echo "  make format     - Format code"
	@echo ""
	@echo "Network Commands:"
	@echo "  make localnet   - Configure for localnet"
	@echo "  make devnet     - Configure for devnet"
	@echo "  make mainnet    - Configure for mainnet"
	@echo ""

install:
	@echo "📦 Installing dependencies..."
	yarn install
	@echo "✅ Dependencies installed"

build:
	@echo "🔨 Building program..."
	anchor build
	@echo "✅ Build complete"

test:
	@echo "🧪 Running tests..."
	anchor test
	@echo "✅ Tests complete"

test-local:
	@echo "🧪 Running tests on local validator..."
	anchor test --skip-local-validator
	@echo "✅ Tests complete"

deploy:
	@echo "🚀 Deploying program..."
	anchor deploy
	@echo "✅ Deployment complete"

clean:
	@echo "🧹 Cleaning build artifacts..."
	rm -rf target/
	rm -rf node_modules/
	rm -rf test-ledger/
	@echo "✅ Clean complete"

lint:
	@echo "🔍 Running linter..."
	cargo clippy -- -D warnings
	yarn prettier --check .
	@echo "✅ Lint complete"

format:
	@echo "✨ Formatting code..."
	cargo fmt
	yarn prettier --write .
	@echo "✅ Format complete"

localnet:
	@echo "🔧 Configuring for localnet..."
	solana config set --url localhost
	@echo "✅ Configured for localnet"

devnet:
	@echo "🔧 Configuring for devnet..."
	solana config set --url devnet
	@echo "✅ Configured for devnet"

mainnet:
	@echo "⚠️  Configuring for MAINNET..."
	@echo "⚠️  WARNING: This is the production network!"
	@read -p "Are you sure? [y/N] " -n 1 -r; \
	echo; \
	if [[ $$REPLY =~ ^[Yy]$$ ]]; then \
		solana config set --url mainnet-beta; \
		echo "✅ Configured for mainnet"; \
	else \
		echo "❌ Cancelled"; \
	fi

validator:
	@echo "🏃 Starting local validator..."
	solana-test-validator

keys:
	@echo "🔑 Generating new keypair..."
	solana-keygen new --outfile ~/.config/solana/id.json

balance:
	@echo "💰 Checking balance..."
	solana balance

airdrop:
	@echo "💧 Requesting airdrop..."
	solana airdrop 2

program-id:
	@echo "🆔 Program ID:"
	@solana address -k target/deploy/solana_amm-keypair.json

verify:
	@echo "✅ Verifying installation..."
	@command -v solana >/dev/null 2>&1 || { echo "❌ Solana CLI not installed"; exit 1; }
	@command -v anchor >/dev/null 2>&1 || { echo "❌ Anchor CLI not installed"; exit 1; }
	@command -v node >/dev/null 2>&1 || { echo "❌ Node.js not installed"; exit 1; }
	@echo "✅ All dependencies installed correctly"
	@echo ""
	@echo "Versions:"
	@solana --version
	@anchor --version
	@node --version
