/**
 * Crypto Paper Trading Backend
 * - Express REST API
 * - Binance WebSocket market data feed (candles)
 * - Paper-trading engine (in-memory)
 * - WebSocket endpoint for real-time session updates
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const Joi = require('joi');
const http = require('http');
const { WebSocketServer } = require('ws');

const app = express();
const server = http.createServer(app);

// Middleware
app.use(helmet());
app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(express.json());

// Rate limiter
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/', limiter);

// In-memory stores
const sessions = {};        // sessionId -> session object
const wsClients = {};       // sessionId -> frontend WebSocket client

// WebSocket server for real-time paper-trading updates
// Path: /ws/paper/:sessionId
const wss = new WebSocketServer({ noServer: true });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://localhost');
  const sessionId = url.pathname.split('/').pop();
  console.log('[WS] Client connected to session', sessionId);

  wsClients[sessionId] = ws;

  ws.on('close', () => {
    console.log('[WS] Client disconnected from session', sessionId);
    delete wsClients[sessionId];
  });

  ws.on('error', (err) => {
    console.error('[WS] Error for session', sessionId, err.message);
  });
});

function broadcastToSession(sessionId, message) {
  const ws = wsClients[sessionId];
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(message));
  }
}

// Technical indicators (self-contained)
function rsi(prices, period = 14) {
  if (!prices || prices.length < period + 1) return null;
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const change = prices[i] - prices[i - 1];
    if (change > 0) gains += change; else losses -= change;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  const result = [null];
  if (avgLoss === 0) { result.push(100); }
  else { const rs = avgGain / avgLoss; result.push(100 - 100 / (1 + rs)); }
  for (let i = period + 1; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    if (avgLoss === 0) { result.push(100); }
    else { const rs = avgGain / avgLoss; result.push(100 - 100 / (1 + rs)); }
  }
  return result;
}

// Binance WebSocket client (candles)
const wsMap = {};
function subscribeCandles(symbol, timeframe) {
  const key = `${symbol.toLowerCase()}-${timeframe}`;
  if (wsMap[key]) return wsMap[key];
  const wsUrl = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@kline_${timeframe}`;
  const ws = new WebSocket(wsUrl);
  ws.on('open', () => console.log('[Binance WS] Subscribed to', key));
  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data);
      if (msg.k && msg.k.c) {
        const candle = {
          ts: msg.k.t, open: parseFloat(msg.k.o), high: parseFloat(msg.k.h),
          low: parseFloat(msg.k.l), close: parseFloat(msg.k.c),
          volume: parseFloat(msg.k.v), symbol: symbol.toUpperCase(),
          timeframe, isFinal: msg.k.x,
        };
        Object.values(sessions).forEach((session) => {
          if (session.symbol === symbol.toUpperCase() && session.timeframe === timeframe && session.isActive) {
            session.candles.push(candle);
            if (session.candles.length > 200) session.candles = session.candles.slice(-200);
            if (candle.isFinal) runStrategyForSession(session);
            broadcastToSession(session.id, { type: 'candle', candle });
          }
        });
      }
    } catch (e) { console.error('[Binance WS] Parse error:', e.message); }
  });
  ws.on('error', (err) => console.error('[Binance WS] Error for', key, err.message));
  ws.on('close', () => {
    console.log('[Binance WS] Closed for', key, 'reconnecting in 5s');
    delete wsMap[key];
    setTimeout(() => { wsMap[key] = subscribeCandles(symbol, timeframe); }, 5000);
  });
  wsMap[key] = ws;
  return ws;
}

// Strategy engine (RSI mean revert)
function runStrategyForSession(session) {
  const { candles, params } = session;
  if (candles.length < 15) return;
  const closePrices = candles.map((c) => c.close);
  const rsiValues = rsi(closePrices, params.rsiPeriod || 14);
  const currentRsi = rsiValues[rsiValues.length - 1];
  if (currentRsi === null) return;
  const latestCandle = candles[candles.length - 1];
  let signal = 'HOLD';
  let reason = `RSI ${currentRsi.toFixed(2)} is neutral`;
  if (currentRsi < (params.oversold || 30)) {
    signal = 'BUY';
    reason = `RSI ${currentRsi.toFixed(2)} below oversold ${params.oversold || 30}`;
  } else if (currentRsi > (params.overbought || 70)) {
    signal = 'SELL';
    reason = `RSI ${currentRsi.toFixed(2)} above overbought ${params.overbought || 70}`;
  }
  if (signal !== 'HOLD' && signal !== session.lastSignal) {
    session.lastSignal = signal;
    executePaperTrade(session, signal, latestCandle.close, reason);
  }
}

function executePaperTrade(session, side, price, reason) {
  const { balance, position, entryPrice, params } = session;
  const positionSizePct = params.positionSizePct || 2;
  const tradeQty = (balance * (positionSizePct / 100)) / price;
  const fee = tradeQty * price * 0.001;
  let pnl = 0;
  let newPosition = position;
  let newEntry = entryPrice;
  let newBalance = balance;
  if (side === 'BUY' && position <= 0) {
    newBalance = balance - tradeQty * price - fee;
    newPosition = tradeQty;
    newEntry = price;
  } else if (side === 'SELL' && position > 0) {
    pnl = (price - entryPrice) * position - fee;
    newBalance = balance + price * position - fee;
    newPosition = 0;
    newEntry = null;
  }
  const trade = {
    ts: Date.now(), side, price, qty: tradeQty, pnl, reason, balanceAfter: newBalance,
  };
  session.trades.push(trade);
  session.balance = newBalance;
  session.position = newPosition;
  session.entryPrice = newEntry;
  broadcastToSession(session.id, { type: 'trade', ...trade });
  broadcastToSession(session.id, {
    type: 'equity',
    balance: newBalance,
    unrealizedPnl:
      newPosition > 0 && session.candles.length > 0
        ? newPosition * (session.candles[session.candles.length - 1].close - newEntry)
        : 0,
  });
}

// API: List available strategies
app.get('/api/strategies', (req, res) => {
  res.json([
    {
      id: 'rsi_mean_revert',
      name: 'RSI Mean Revert',
      description:
        'Buy when RSI < oversold, sell when RSI > overbought. Uses 1-minute candles from Binance WS.',
      defaultParams: { rsiPeriod: 14, oversold: 30, overbought: 70, positionSizePct: 2 },
    },
  ]);
});

// API: Launch a paper-trading session
const launchSchema = Joi.object({
  strategyId: Joi.string().required(),
  symbol: Joi.string().required().default('BTCUSDT'),
  timeframe: Joi.string().valid('1m', '5m', '15m', '1h', '4h', '1d').default('1m'),
  initialBalance: Joi.number().positive().default(10000),
  params: Joi.object().default({}),
});

app.post('/api/sessions/launch', (req, res) => {
  const { error, value } = launchSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details.map((x) => x.message) });
  }
  const { strategyId, symbol, timeframe, initialBalance = 10000, params = {} } = value;
  const sessionId = `${symbol.toUpperCase()}-${Date.now()}`;
  subscribeCandles(symbol, timeframe);
  sessions[sessionId] = {
    id: sessionId, symbol: symbol.toUpperCase(), timeframe,
    balance: initialBalance, position: 0, entryPrice: null,
    trades: [], candles: [], isActive: true,
    strategyId, params, lastSignal: null,
  };
  broadcastToSession(sessionId, { type: 'equity', balance: initialBalance, unrealizedPnl: 0 });
  res.json({ sessionId, symbol: symbol.toUpperCase(), timeframe, initialBalance, strategyId, params });
});

// API: Get session status
app.get('/api/sessions/:sessionId', (req, res) => {
  const session = sessions[req.params.sessionId];
  if (!session) return res.status(404).json({ error: 'Session not found' });
  const lastCandle = session.candles.length > 0 ? session.candles[session.candles.length - 1] : null;
  res.json({
    sessionId: session.id, symbol: session.symbol, timeframe: session.timeframe,
    balance: session.balance, position: session.position, entryPrice: session.entryPrice,
    unrealizedPnl: session.position > 0 && lastCandle ? session.position * (lastCandle.close - session.entryPrice) : 0,
    trades: session.trades, lastSignal: session.lastSignal,
  });
});

// API: Stop a session
app.post('/api/sessions/:sessionId/stop', (req, res) => {
  const session = sessions[req.params.sessionId];
  if (!session) return res.status(404).json({ error: 'Session not found' });
  session.isActive = false;
  res.json({ message: 'Session stopped', sessionId: session.id });
});

// API: Performance report
app.get('/api/reports/:sessionId', (req, res) => {
  const session = sessions[req.params.sessionId];
  if (!session) return res.status(404).json({ error: 'Session not found' });
  const equityCurve = session.trades.map((t) => ({ ts: t.ts, balance: t.balanceAfter }));
  equityCurve.unshift({ ts: session.trades[0]?.ts || Date.now(), balance: 10000 });
  res.json({
    sessionId: session.id, symbol: session.symbol,
    initialBalance: 10000, finalBalance: session.balance,
    totalPnL: session.balance - 10000,
    trades: session.trades, equityCurve,
  });
});

// API: Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok', binanceWs: Object.keys(wsMap).length,
    activeSessions: Object.values(sessions).filter((s) => s.isActive).length,
    totalSessions: Object.keys(sessions).length,
  });
});

// WebSocket upgrade handler
server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname.startsWith('/ws/paper/')) {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    socket.destroy();
  }
});

// Start
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log('[Backend] Listening on http://localhost:' + PORT);
  console.log('[Backend] WS endpoint: ws://localhost:' + PORT + '/ws/paper/:sessionId');
});

