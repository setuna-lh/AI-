const BASE = 'http://localhost:8000/api/v1';

async function fetchAPI<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export const api = {
  // Market sentiment
  getMarketIndex: () => fetchAPI<{
    market_sentiment: number; market_sentiment_median: number;
    bullish_pct: number; bearish_pct: number; stock_count: number;
  }>('/sentiment/market-index'),

  getTopSentiment: (limit = 10, ascending = false) =>
    fetchAPI<Array<{
      code: string; sentiment_score: number; bullish_ratio: number;
      bearish_ratio: number; news_count: number; momentum: number; anomaly: number;
    }>>(`/sentiment/top?limit=${limit}&ascending=${ascending}`),

  getStockSentiment: (code: string) =>
    fetchAPI<{
      code: string; sentiment_score: number; bullish_ratio: number;
      bearish_ratio: number; neutral_ratio: number; news_count: number;
      sentiment_momentum: number; anomaly_flag: number;
    }>(`/sentiment/stock/${code}`),

  // Signals
  getRecentSignals: (days = 7) =>
    fetchAPI<Array<{
      code: string; signal_type: string; strength: number;
      reason: string; signal_date: string;
    }>>(`/signals/recent?days=${days}`),

  getAnomalyAlerts: () =>
    fetchAPI<Array<{
      code: string; sentiment_score: number;
      momentum: number; calc_date: string;
    }>>('/signals/anomaly'),

  generateSignals: (topN = 10) =>
    fetchAPI<{ status: string; signals_count: number }>(
      `/signals/generate?top_n=${topN}`, { method: 'POST' }
    ),

  // Data sync
  syncStocks: () =>
    fetchAPI<{ status: string; message: string }>(
      '/data/sync/stocks', { method: 'POST' }
    ),

  syncKline: (codes: string, days = 30) =>
    fetchAPI<{ status: string; message: string }>(
      `/data/sync/kline?codes=${encodeURIComponent(codes)}&days=${days}`,
      { method: 'POST' }
    ),

  syncNews: (codes: string, days = 7) =>
    fetchAPI<{ status: string; message: string }>(
      `/data/sync/news?codes=${encodeURIComponent(codes)}&days=${days}`,
      { method: 'POST' }
    ),

  // Sentiment pipeline
  runSentimentAnalysis: () =>
    fetchAPI<{ status: string; message: string }>(
      '/sentiment/analyze', { method: 'POST' }
    ),

  buildFactors: (codes?: string) =>
    fetchAPI<{ status: string; factors_built: number }>(
      `/sentiment/build-factors${codes ? `?codes=${encodeURIComponent(codes)}` : ''}`,
      { method: 'POST' }
    ),

  // Backtest
  runBacktest: (startDate: string, endDate: string, topN = 10) =>
    fetchAPI<{
      strategy_name: string; total_return: number; annual_return: number;
      sharpe_ratio: number; max_drawdown: number; win_rate: number;
      equity_curve: number[];
    }>(`/backtest/run?start_date=${startDate}&end_date=${endDate}&top_n=${topN}`,
      { method: 'POST' }),

  getBacktestHistory: (limit = 10) =>
    fetchAPI<Array<{
      id: number; strategy_name: string; total_return: number;
      sharpe_ratio: number; max_drawdown: number; win_rate: number;
      created_at: string;
    }>>(`/backtest/history?limit=${limit}`),

  // Health
  health: () => fetchAPI<{ status: string; app: string }>('/health'),
};
