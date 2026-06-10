import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import MarketOverview from './pages/MarketOverview';
import StockDetail from './pages/StockDetail';
import SignalCenter from './pages/SignalCenter';
import BacktestReport from './pages/BacktestReport';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<MarketOverview />} />
          <Route path="/stock" element={<StockDetail />} />
          <Route path="/signals" element={<SignalCenter />} />
          <Route path="/backtest" element={<BacktestReport />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
