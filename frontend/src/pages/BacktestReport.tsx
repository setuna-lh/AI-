import { useEffect, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Play, History } from 'lucide-react';
import { api } from '../api';

interface BacktestResult {
  strategy_name: string;
  total_return: number;
  annual_return: number;
  sharpe_ratio: number;
  max_drawdown: number;
  win_rate: number;
  equity_curve?: number[];
}

interface BacktestHistory {
  id: number;
  strategy_name: string;
  total_return: number;
  sharpe_ratio: number;
  max_drawdown: number;
  win_rate: number;
  created_at: string;
}

export default function BacktestReport() {
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [history, setHistory] = useState<BacktestHistory[]>([]);
  const [startDate, setStartDate] = useState('2025-01-01');
  const [endDate, setEndDate] = useState('2025-12-31');
  const [topN, setTopN] = useState(10);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const fetchHistory = async () => {
    const h = await api.getBacktestHistory(10);
    setHistory(h);
  };

  useEffect(() => { fetchHistory(); }, []);

  const runBacktest = async () => {
    setRunning(true);
    setError('');
    try {
      const r = await api.runBacktest(startDate, endDate, topN);
      setResult(r);
      await fetchHistory();
    } catch {
      setError('回测运行失败，请确认数据已同步');
    }
    setRunning(false);
  };

  const curveOption = result?.equity_curve ? {
    tooltip: { trigger: 'axis' },
    grid: { left: 50, right: 20, top: 20, bottom: 30 },
    xAxis: {
      type: 'category',
      data: result.equity_curve.map((_, i) => `${startDate.slice(0, 7)} T+${i}`),
      axisLabel: { color: '#999', fontSize: 10 }
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: '#999', fontSize: 10, formatter: (v: number) => v.toFixed(2) },
      splitLine: { lineStyle: { color: '#252836' } }
    },
    series: [{
      type: 'line',
      data: result.equity_curve,
      smooth: true,
      lineStyle: { color: '#3b82f6', width: 2 },
      areaStyle: { color: 'rgba(59,130,246,0.1)' },
      symbol: 'none'
    }]
  } : {};

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">回测报告</h2>
          <p className="text-xs text-gray-500 mt-1">情绪多空策略历史表现评估</p>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
        <div className="flex items-end gap-4 flex-wrap">
          <div>
            <label className="text-[11px] text-gray-500 block mb-1">开始日期</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
              className="bg-dark-700 border border-dark-600 rounded px-3 py-1.5 text-sm text-gray-200" />
          </div>
          <div>
            <label className="text-[11px] text-gray-500 block mb-1">结束日期</label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
              className="bg-dark-700 border border-dark-600 rounded px-3 py-1.5 text-sm text-gray-200" />
          </div>
          <div>
            <label className="text-[11px] text-gray-500 block mb-1">Top N</label>
            <input type="number" value={topN} onChange={e => setTopN(Number(e.target.value))}
              min={3} max={50}
              className="bg-dark-700 border border-dark-600 rounded px-3 py-1.5 text-sm text-gray-200 w-20" />
          </div>
          <button
            onClick={runBacktest}
            disabled={running}
            className="flex items-center gap-2 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-sm rounded-md transition-colors disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            {running ? '运行中...' : '运行回测'}
          </button>
        </div>
        {error && <p className="text-xs text-red-400 mt-3">{error}</p>}
      </div>

      {result && (
        <>
          {/* Metrics */}
          <div className="grid grid-cols-5 gap-4">
            <MetricCard label="总收益" value={(result.total_return * 100).toFixed(2) + '%'}
              color={result.total_return > 0 ? '#ef4444' : '#22c55e'} />
            <MetricCard label="年化收益" value={(result.annual_return * 100).toFixed(2) + '%'}
              color={result.annual_return > 0 ? '#ef4444' : '#22c55e'} />
            <MetricCard label="夏普比率" value={result.sharpe_ratio.toFixed(2)}
              color={result.sharpe_ratio > 1 ? '#ef4444' : result.sharpe_ratio > 0 ? '#f59e0b' : '#6b7280'} />
            <MetricCard label="最大回撤" value={(result.max_drawdown * 100).toFixed(2) + '%'}
              color="#22c55e" />
            <MetricCard label="胜率" value={(result.win_rate * 100).toFixed(1) + '%'}
              color={result.win_rate > 0.5 ? '#ef4444' : '#f59e0b'} />
          </div>

          {/* Equity Curve */}
          <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
            <h3 className="text-sm font-medium mb-4">权益曲线</h3>
            {result.equity_curve ? (
              <ReactECharts option={curveOption} style={{ height: 320 }} />
            ) : (
              <div className="text-gray-500 text-sm text-center py-20">无权益曲线数据</div>
            )}
          </div>
        </>
      )}

      {/* History */}
      <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
        <div className="flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-gray-400" />
          <h3 className="text-sm font-medium">历史回测记录</h3>
        </div>
        {history.length === 0 ? (
          <p className="text-gray-500 text-sm py-4 text-center">暂无记录</p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-gray-500 border-b border-dark-600">
                <th className="text-left pb-2">策略</th>
                <th className="text-right pb-2">总收益</th>
                <th className="text-right pb-2">夏普</th>
                <th className="text-right pb-2">最大回撤</th>
                <th className="text-right pb-2">胜率</th>
                <th className="text-right pb-2">时间</th>
              </tr>
            </thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id} className="border-b border-dark-700/50">
                  <td className="py-2">{h.strategy_name}</td>
                  <td className="py-2 text-right" style={{ color: h.total_return > 0 ? '#ef4444' : '#22c55e' }}>
                    {(h.total_return * 100).toFixed(2)}%
                  </td>
                  <td className="py-2 text-right text-gray-400">{h.sharpe_ratio?.toFixed(2)}</td>
                  <td className="py-2 text-right text-gray-400">{(h.max_drawdown * 100).toFixed(2)}%</td>
                  <td className="py-2 text-right text-gray-400">{(h.win_rate * 100).toFixed(1)}%</td>
                  <td className="py-2 text-right text-gray-500">{h.created_at?.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function MetricCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-2xl font-bold mt-2" style={{ color }}>{value}</p>
    </div>
  );
}
