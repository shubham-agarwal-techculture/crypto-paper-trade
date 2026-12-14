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


---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Backend** | Node.js, Express, `ws` (WebSocket server), `ccxt` (Binance client), `joi` (validation) |
| **Frontend** | React 18, Vite, React Router, Axios |
| **Web Server** | Nginx (serves built React app, SPA fallback) |
| **Database** | PostgreSQL 15 (ready for persistence; sessions currently in‑memory) |
| **Container** | Docker + Docker Compose |

---

## 📁 Project Structure

```
crypto_paper_trade/
├── backend/
│   ├── package.json
│   ├── Dockerfile
│   └── src/
│       ├── index.js
│       └── strategies/
│           └── manifest.json
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── Dockerfile
│   ├── nginx/
│   │   └── default.conf
│   ├── public/
│   │   └── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       └── pages/
│           ├── Home.jsx
│           ├── StrategyMarket.jsx
│           ├── SessionDetail.jsx
│           └── Report.jsx
├── docker-compose.yml
├── .gitignore
└── README.md

---

## 📋 Prerequisites

- **Docker** & **Docker Compose** (recommended — fastest way to run everything)
- Or **Node.js 20+** + **npm** if you want to run backend/frontend locally without Docker
- Internet access (Binance WebSocket requires outbound TLS to `wss://stream.binance.com:9443`)

---

## 🛠️ Installation & Startup

### Option 1: Docker (Recommended)

```bash
# 1. Open the project folder
cd D:\projects-shubham\02.06.2026\crypto_paper_trade

# 2. Build and start all services
docker compose up --build

# 3. Open the UI in your browser
#    http://localhost:3000
```

Services started:
- **Backend** → `http://localhost:5000`
- **Frontend** → `http://localhost:3000`
- **PostgreSQL** → `localhost:5432` (user: `user`, password: `password`, db: `paper_trade`)

To stop:
```bash
docker compose down
```

To wipe everything (including DB data) and start fresh:
```bash
docker compose down --volumes --remove-orphans
docker compose up --build
```

### Option 2: Local (without Docker)

#### Backend

```bash
cd backend
npm install
npm run dev          # starts Express on http://localhost:5000
```

#### Frontend

```bash
cd frontend
npm install
npm run dev          # starts Vite dev server on http://localhost:5173
```

Then open `http://localhost:5173` in your browser.

> **Note:** In local mode, the frontend connects to `http://localhost:5000/api` via the `VITE_API_URL` environment variable (set in `docker-compose.yml` or a `.env` file).


---

## 🎮 How to Use

### 1. Open the UI

Go to **http://localhost:3000**.

### 2. Browse Strategies

Click **Strategy Market**. You'll see available strategies (currently **RSI Mean Revert**).

### 3. Launch a Paper Session

Click **Launch Paper Session**. The UI will:
- POST to `/api/sessions/launch`
- Subscribe to Binance WS for the selected symbol/timeframe
- Redirect to **Session Detail**

### 4. Watch Live Trading

On the **Session Detail** page you'll see:
- Live 1‑minute candles from Binance WS
- BUY/SELL signals when RSI crosses oversold/overbought thresholds
- Paper trade executions (fee: 0.1%)
- Current balance and unrealized P&L
- Recent candles in a JSON block

### 5. Stop & Review

Click **Stop Session** → the backend stops processing new candles → you're redirected to **Performance Report** showing:
- All trades with side, price, qty, PnL
- Equity curve data
- Final balance vs. initial balance


---

## 🔌 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Service health + WS stream count |
| `GET` | `/api/strategies` | List available strategies |
| `POST` | `/api/sessions/launch` | Start a paper‑trading session |
| `GET` | `/api/sessions/:sessionId` | Get session status (balance, position, trades) |
| `POST` | `/api/sessions/:sessionId/stop` | Stop a running session |
| `GET` | `/api/reports/:sessionId` | Get trade history + equity curve |

### Example: Launch a session

```bash
curl -X POST http://localhost:5000/api/sessions/launch \
  -H "Content-Type: application/json" \
  -d '{
    "strategyId": "rsi_mean_revert",
    "symbol": "BTCUSDT",
    "timeframe": "1m",
    "initialBalance": 10000,
    "params": { "rsiPeriod": 14, "oversold": 30, "overbought": 70, "positionSizePct": 2 }
  }'
```

Response:
```json
{
  "sessionId": "BTCUSDT-1702598400000",
  "symbol": "BTCUSDT",
  "timeframe": "1m",
  "initialBalance": 10000,
  "strategyId": "rsi_mean_revert",
  "params": { "rsiPeriod": 14, "oversold": 30, "overbought": 70, "positionSizePct": 2 }
}
```


---

## 🔌 WebSocket Events

The frontend connects to:

```
ws://localhost:5000/ws/paper/:sessionId
```

Messages sent from server to client:

| Type | Payload | Description |
|------|---------|-------------|
| `candle` | `{ type: "candle", candle: {...} }` | New 1‑minute candle from Binance |
| `trade` | `{ type: "trade", side, price, qty, pnl, reason, ts, balanceAfter }` | Paper order filled |
| `equity` | `{ type: "equity", balance, unrealizedPnl }` | Updated balance / unrealized P&L |

Client can send:
```json
{ "type": "joinSession", "sessionId": "..." }
```
(optional — mainly for bookkeeping)


---

## 🧩 Adding a New Strategy

1. Create a folder under `backend/src/strategies/`, e.g. `macd_cross/`
2. Add `manifest.json`:
   ```json
   {
     "id": "macd_cross",
     "name": "MACD Cross",
     "description": "Buy when MACD line crosses above signal",
     "timeframe": "5m",
     "params": { "fast": 12, "slow": 26, "signal": 9, "positionSizePct": 2 }
   }
   ```
3. Add `index.js` exporting a `run(candles, params)` function that returns:
   ```js
   { signal: "BUY" | "SELL" | "HOLD", reason: "..." }
   ```
4. Restart the backend — the new strategy will appear in `/api/strategies` and in the UI.


---

## ⚙️ Configuration

| Env Var | Default | Description |
|---------|---------|-------------|
| `PORT` | `5000` | Backend HTTP port |
| `NODE_ENV` | `production` | Node environment |
| `VITE_API_URL` | `http://localhost:5000/api` | Frontend API base URL |
| `POSTGRES_DB` | `paper_trade` | Database name |
| `POSTGRES_USER` | `user` | DB user |
| `POSTGRES_PASSWORD` | `password` | DB password |

Edit `docker-compose.yml` or create a `.env` file in the respective service folders to override.


---

## ⚠️ Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|--------------|-----|
| **White screen / blank page** | Nginx not serving SPA fallback | Ensure `frontend/nginx/default.conf` is copied into the Nginx container (see Dockerfile) and containers are rebuilt |
| **CORS error** | Backend not allowing frontend origin | Backend uses `cors({ origin: 'http://localhost:3000', credentials: true })` — restart backend if you changed it |
| **WebSocket connection failed** | Backend not running or port blocked | Check `docker ps` and `docker logs crypto_paper_trade-backend-1` |
| **No candles arriving** | Binance WS unreachable (firewall/proxy) | Verify outbound access to `wss://stream.binance.com:9443` |
| **Port 5000 already in use** | Another process holds the port | Kill the process (`taskkill /PID <pid> /F` on Windows) or change `PORT` in `backend/.env` |

### Useful commands

```bash
# View all logs
docker compose logs -f

# View backend logs only
docker logs crypto_paper_trade-backend-1

# View frontend logs only
docker logs crypto_paper_trade-frontend-1

# Restart a single service
docker compose restart backend
```


---

## 📄 License

MIT License — feel free to use, modify, and distribute.

---

**Happy paper trading!** 📊🚀

```
