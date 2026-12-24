FROM node:22-bookworm-slim
ENV NEXT_TELEMETRY_DISABLED=1 PLAYWRIGHT_BROWSERS_PATH=/opt/ensaf-browsers
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl sqlite3 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci && npx playwright install --with-deps chromium
COPY . .
RUN npx prisma generate && ENSAF_HOSTED=true npm run build
ENV NODE_ENV=production ENSAF_HOSTED=true PORT=3000 \
 DATABASE_URL=file:/var/lib/ensaf/ensaf.db UPLOAD_DIR=/var/lib/ensaf/uploads
EXPOSE 3000
USER node
CMD ["sh", "scripts/hosted-start.sh"]
