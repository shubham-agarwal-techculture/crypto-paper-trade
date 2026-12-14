import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <section style={{ padding: '2rem' }}>
      <h1>Crypto Paper Trading</h1>
      <p>
        Welcome to the paper‑trading platform. Use the navigation to explore
        strategies, launch a session, or view reports.
      </p>
      <div style={{ marginTop: '1rem' }}>
        <Link to="/market" style={{ marginRight: '1rem' }}>Strategy Market</Link>
        <Link to="/report">Performance Reports</Link>
      </div>
    </section>
  );
}
