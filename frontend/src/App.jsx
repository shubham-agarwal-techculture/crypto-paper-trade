import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import StrategyMarket from './pages/StrategyMarket';
import SessionDetail from './pages/SessionDetail';
import Report from './pages/Report';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/market" element={<StrategyMarket />} />
        <Route path="/session/:sessionId" element={<SessionDetail />} />
        <Route path="/report/:sessionId" element={<Report />} />
      </Routes>
    </Router>
  );
}

export default App;
