# Multi-stage production build for Lumen (Rust / Axum / Askama)
FROM rust:slim-bookworm AS builder

WORKDIR /app

# Cache dependencies before copying app source
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo "fn main() {}" > src/main.rs \
    && cargo build --release --locked \
    && rm -rf src

# Copy source and compile-time Askama templates
COPY src ./src
COPY templates ./templates

# Touch main.rs so cargo rebuilds the real binary instead of the cached stub
RUN touch src/main.rs && cargo build --release --locked

# Minimal runtime image
FROM debian:bookworm-slim AS runtime

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --no-create-home lumen

WORKDIR /app

COPY --from=builder /app/target/release/lumen /usr/local/bin/lumen
COPY static ./static

ENV HOST=0.0.0.0 \
    PORT=3000

USER lumen
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["/usr/local/bin/lumen", "--healthcheck"]

CMD ["/usr/local/bin/lumen"]
