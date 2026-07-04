FROM oven/bun:1
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY prisma ./prisma
RUN bunx prisma generate
COPY src ./src
EXPOSE 3002
# ponytail: db push on boot = lazy migrations; switch to `prisma migrate deploy` when schema churn matters
CMD ["sh", "-c", "bunx prisma db push --skip-generate && bun run src/index.ts"]
