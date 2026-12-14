# 📈 Crypto Paper Trading System

A full-stack, web-based paper trading platform that connects to **Binance WebSocket** for real‑time market data and lets you test multiple trading strategies with **paper money** — no real funds at risk.

---

## 🚀 Features

| Feature | Description |
|---------|-------------|
| **Binance WebSocket feed** | Live 1‑minute candle data streamed directly from `wss://stream.binance.com:9443` |
| **Paper‑trading engine** | Simulated buy/sell orders with virtual balance, position tracking, and fee modeling (0.1%) |
| **Strategy sandbox** | Strategies are isolated modules; adding a new one only requires a `manifest.json` + strategy file |
| **Web UI** | React SPA served by Nginx — launch sessions, watch live candles/trades, view performance reports |
| **Real‑time updates** | Native WebSocket (`ws://localhost:5000/ws/paper/:sessionId`) pushes candles, trades, and equity to the frontend |
| **REST API** | `/api/strategies`, `/api/sessions/launch`, `/api/sessions/:id`, `/api/sessions/:id/stop`, `/api/reports/:id`, `/api/health` |
| **Docker ready** | One‑command `docker compose up --build` spins up backend, frontend, and PostgreSQL |
