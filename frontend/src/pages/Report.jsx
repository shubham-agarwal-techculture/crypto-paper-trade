import { useParams, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export default function Report() {
  const { sessionId } = useParams();
  const [trades, setTrades] = useState([]);
  const [equityCurve, setEquityCurve] = useState([]);

  useEffect(() => {
    // In a real app we would fetch from /api/reports/:sessionId
    // Here we simulate with a fetch
    fetch(`/api/reports/${sessionId}`)
      .then((res) => res.json())
      .then((data) => {
        setTrades(data.trades);
        setEquityCurve(data.equityCurve);
      });
  }, [sessionId]);

  const format = (num) => Number(num).toFixed(2);

  return (
    <section style={{ padding: '2rem' }}>
      <h1>Performance Report – {sessionId}</h1>
      <Link to="/" style={{ marginRight: '1rem' }}>← Back</Link>

      <h3>Trade Summary</h3>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {trades.map((t, i) => (
          <li key={i}>
            {t.side} @ {format(t.price)} – PnL: {format(t.pnl)}
          </li>
        ))}
      </ul>

      <h3>Equity Curve Data</h3>
      <pre>{JSON.stringify(equityCurve, null, 2)}</pre>
    </section>
  );
}
