import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const strategies = [
  { id: 'rsi_mean_revert', name: 'RSI Mean Revert', description: 'Buy when RSI < 30, sell when RSI > 70' },
];

export default function StrategyMarket() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  const handleLaunch = async (strategy) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/sessions/launch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          strategyId: strategy.id,
          symbol: 'BTCUSDT',
          timeframe: '1m',
          initialBalance: 10000,
          params: { rsiPeriod: 14, oversold: 30, overbought: 70, positionSizePct: 2 },
        }),
      });
      const data = await res.json();
      if (data.sessionId) {
        navigate(`/session/${data.sessionId}`);
      } else {
        alert('Launch failed: ' + JSON.stringify(data.error));
      }
    } catch (err) {
      alert('Error launching session: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section style={{ padding: '2rem' }}>
      <h1>Strategy Market</h1>
      <p>Choose a strategy to test with paper trading.</p>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {strategies.map((s) => (
          <li key={s.id} style={{ marginBottom: '1rem', background: '#fff', padding: '1rem', borderRadius: '4px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
            <h3>{s.name}</h3>
            <p>{s.description}</p>
            <button
              onClick={() => handleLaunch(s)}
              disabled={loading}
              style={{ width: '100%', padding: '0.5rem', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1 }}
            >
              {loading ? 'Launching…' : 'Launch Paper Session'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
