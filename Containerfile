# Multi-stage container build for summer-admin-template.
# Mirrors the pattern used in /Users/anubis/404net/feimai/s3-rust/Containerfile.

# Stage 1: Build frontend
FROM docker.io/node:22-slim AS frontend-builder

RUN npm install -g pnpm@10

WORKDIR /app/frontend

COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY frontend/ ./
RUN pnpm build

# Stage 2: cargo-chef planner
FROM docker.io/rust:1.89-slim AS planner

WORKDIR /app
RUN cargo install cargo-chef --locked

COPY Cargo.toml Cargo.lock ./
COPY src/ src/
COPY migration/ migration/
RUN cargo chef prepare --recipe-path recipe.json

# Stage 3: Build dependencies (cached layer)
FROM docker.io/rust:1.89-slim AS backend-builder

WORKDIR /app
RUN apt-get update && apt-get install -y \
    pkg-config \
    libssl-dev \
    && rm -rf /var/lib/apt/lists/*

RUN cargo install cargo-chef --locked

COPY --from=planner /app/recipe.json recipe.json
RUN cargo chef cook --release --recipe-path recipe.json

# Stage 4: Build the application
COPY Cargo.toml Cargo.lock ./
COPY src/ src/
COPY migration/ migration/

RUN cargo build --release --bin summer-admin-template

# Stage 5: Runtime image
FROM docker.io/debian:bookworm-slim

RUN apt-get update && apt-get install -y \
    ca-certificates \
    libssl3 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=backend-builder /app/target/release/summer-admin-template .
COPY config/ ./config/
COPY --from=frontend-builder /app/frontend/dist ./static

EXPOSE 8000

CMD ["./summer-admin-template"]
