default: dev

# Run the backend with hot-reload (requires cargo-watch)
dev:
    cargo watch -x run

# Run database migrations
migrate:
    cd migration && cargo run -- up

# Generate a new migration file
migrate-new name:
    cd migration && cargo run -- generate {{name}}

# Roll back the last migration
migrate-down:
    cd migration && cargo run -- down

# Run unit tests
test:
    cargo test

# Build release binary
build:
    cargo build --release

# Frontend dev server (proxies /api -> http://localhost:8000)
frontend-dev:
    cd frontend && pnpm dev

# Build the frontend into ./static (axum ServeDir fallback)
frontend-build:
    cd frontend && pnpm install && pnpm build && rm -rf ../static && cp -r dist ../static

# Build the production container image
container:
    podman build -t summer-admin-template -f Containerfile .

# Clean build artifacts
clean:
    cargo clean
    rm -rf static frontend/dist frontend/node_modules
