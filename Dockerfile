FROM node:24-slim AS base
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/
COPY frontend/package.json frontend/

FROM base AS server
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg curl ca-certificates \
  && curl -fsSL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux -o /usr/local/bin/yt-dlp \
  && chmod +x /usr/local/bin/yt-dlp && rm -rf /var/lib/apt/lists/*
RUN pnpm install --frozen-lockfile --filter @noor/server
COPY shared shared
COPY server server
WORKDIR /app/server

FROM base AS web
RUN pnpm install --frozen-lockfile --filter @noor/frontend
COPY shared shared
COPY frontend frontend
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY
RUN pnpm --filter @noor/frontend build
WORKDIR /app/frontend
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000"]
