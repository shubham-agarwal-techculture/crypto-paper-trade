import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

export default function SessionDetail() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [candles, setCandles] = useState([]);
  const [trades, setTrades] = useState([]);
  const [balance, setBalance] = useState(0);
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [isActive, setIsActive] = useState(true);

  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  // Initialize WebSocket connection
  useEffect(() => {
    if (!sessionId) return;

    const socket = new WebSocket(`ws://localhost:5000/ws/paper/${sessionId}`);

    function reconnect() {
      setTimeout(() => {
        const newSocket = new WebSocket(`ws://localhost:5000/ws/paper/${sessionId}`);
        newSocket.onopen = () => {
          try {
            newSocket.send(JSON.stringify({ type: 'joinSession', sessionId }));
          } catch (e) {
            console.error('Failed to send joinSession', e);
          }
        };
        newSocket.onmessage = handleMessage;
        newSocket.onerror = (error) => console.error('WS error:', error);
        newSocket.onclose = () => reconnect();
      }, 5000);
    }

    function handleMessage(event) {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'candle') {
          setCandles((prev) => {
            const newCandle = {
              ts: msg.candle.ts,
              open: msg.candle.open,
              high: msg.candle.high,
              low: msg.candle.low,
              close: msg.candle.close,
              volume: msg.candle.volume,
            };
            return prev.length > 200 ? [...prev.slice(-199), newCandle] : [...prev, newCandle];
          });
        }
        if (msg.type === 'trade') {
          setTrades((prev) => [...prev, msg]);
        }
        if (msg.type === 'equity') {
          setBalance(msg.balance);
        }
      } catch (e) {
        console.error('WS parse error:', e);
      }
    }

    socket.onopen = () => {
      try {
        socket.send(JSON.stringify({ type: 'joinSession', sessionId }));
      } catch (e) {
        console.error('Failed to send joinSession', e);
      }
    };

    socket.onmessage = handleMessage;
    socket.onerror = (error) => console.error('WS error:', error);
    socket.onclose = () => reconnect();

    return () => {
      socket.close();
    };
  }, [sessionId]);

  const handleStop = async () => {
    try {
      await fetch(`${API_BASE}/sessions/${sessionId}/stop`, { method: 'POST' });
      setIsActive(false);
      navigate(`/report/${sessionId}`);
    } catch (err) {
      alert('Error stopping session: ' + err.message);
    }
  };

  if (!isActive) {
    return null;
  }

  return (
    <section style={{ padding: '2rem' }}>
      <h1>Session Detail – {sessionId}</h1>
      <p>Symbol: {symbol}</p>

      <div style={{ margin: '1rem 0' }}>
        <button onClick={handleStop} style={{ padding: '0.5rem 1rem', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
          Stop Session
        </button>
      </div>

      <div style={{ margin: '1rem 0' }}>
        <h3>Balance: ${balance.toFixed(2)}</h3>
      </div>

      <h3>Trades ({trades.length})</h3>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {trades.map((t, i) => (
          <li key={i} style={{ marginBottom: '0.5rem', background: '#f0f8ff', padding: '0.5rem' }}>
            {t.side} @ {t.price} ({new Date(t.ts).toLocaleTimeString()})
          </li>
        ))}
      </ul>

      <h3>Recent Candles</h3>
      <pre style={{ fontSize: '0.85rem', maxHeight: '300px', overflowY: 'auto' }}>{JSON.stringify(candles.slice(-5), null, 2)}</pre>
    </section>
  );
}
