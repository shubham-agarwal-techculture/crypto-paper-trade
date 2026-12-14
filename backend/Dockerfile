FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY src ./src
COPY src/strategies ./src/strategies

FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/src ./src
COPY --from=builder /app/src/strategies ./strategies
EXPOSE 5000
CMD ["node", "src/index.js"]
