import { useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { Search } from 'lucide-react';
import { api } from '../api';

interface StockSentiment {
  code: string;
  sentiment_score: number;
  bullish_ratio: number;
  bearish_ratio: number;
  neutral_ratio: number;
  news_count: number;
  sentiment_momentum: number;
  anomaly_flag: number;
}

export default function StockDetail() {
  const [code, setCode] = useState('');
  const [data, setData] = useState<StockSentiment | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setMessage('');
    try {
      const result = await api.getStockSentiment(code.trim());
      if ('message' in result && result.message) {
        setMessage(result.message as string);
        setData(null);
      } else {
        setData(result as StockSentiment);
      }
    } catch {
      setMessage('查询失败');
    }
    setLoading(false);
  };

  const pieOption = data ? {
    tooltip: { trigger: 'item' },
    series: [{
      type: 'pie',
      radius: ['50%', '75%'],
      center: ['50%', '50%'],
      label: { show: false },
      data: [
        { value: data.bullish_ratio, name: '看多', itemStyle: { color: '#ef4444' } },
        { value: data.bearish_ratio, name: '看空', itemStyle: { color: '#22c55e' } },
        { value: data.neutral_ratio, name: '中性', itemStyle: { color: '#6b7280' } },
      ]
    }]
  } : {};

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">个股情绪分析</h2>
          <p className="text-xs text-gray-500 mt-1">输入 6 位股票代码查询情绪指标</p>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 max-w-md">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            value={code}
            onChange={e => setCode(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && search()}
            placeholder="输入股票代码, 如 000001"
            className="w-full pl-9 pr-3 py-2 bg-dark-800 border border-dark-600 rounded-md text-sm
                       text-gray-200 placeholder-gray-600 focus:outline-none focus:border-blue-500"
          />
        </div>
        <button
          onClick={search}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-sm rounded-md transition-colors disabled:opacity-50"
        >
          {loading ? '查询中...' : '查询'}
        </button>
      </div>

      {message && (
        <div className="bg-dark-800 border border-dark-600 rounded-lg p-4 text-sm text-gray-400">
          {message}
        </div>
      )}

      {data && (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-5 gap-4">
            <MiniCard label="情绪得分" value={(data.sentiment_score * 100).toFixed(1) + '%'}
              color={data.sentiment_score > 0.6 ? '#ef4444' : data.sentiment_score < 0.4 ? '#22c55e' : '#6b7280'} />
            <MiniCard label="看多占比" value={(data.bullish_ratio * 100).toFixed(1) + '%'} color="#ef4444" />
            <MiniCard label="看空占比" value={(data.bearish_ratio * 100).toFixed(1) + '%'} color="#22c55e" />
            <MiniCard label="相关消息" value={String(data.news_count)} color="#3b82f6" />
            <MiniCard label="情绪动量" value={data.sentiment_momentum.toFixed(3)}
              color={data.sentiment_momentum > 0 ? '#ef4444' : '#22c55e'} />
          </div>

          {/* Chart + Anomaly */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
              <h3 className="text-sm font-medium mb-4">情绪分布</h3>
              <ReactECharts option={pieOption} style={{ height: 260 }} />
            </div>
            <div className="bg-dark-800 rounded-lg border border-dark-600 p-4 space-y-4">
              <h3 className="text-sm font-medium">异常检测</h3>
              <div className={`p-4 rounded-md border ${
                data.anomaly_flag
                  ? 'border-yellow-600/50 bg-yellow-600/10 text-yellow-400'
                  : 'border-dark-600 text-gray-400'
              }`}>
                <p className="text-sm font-medium">
                  {data.anomaly_flag ? '⚠ 情绪异常' : '✓ 情绪正常'}
                </p>
                <p className="text-xs mt-1">
                  {data.anomaly_flag
                    ? '该股情绪出现显著偏离，建议关注相关事件'
                    : '当前情绪在正常范围内波动'}
                </p>
              </div>

              {/* Signal hint */}
              <div className="space-y-2">
                <h4 className="text-xs text-gray-500">策略解读</h4>
                {data.sentiment_score > 0.6 && (
                  <p className="text-xs text-red-400">
                    情绪强烈看多 — 市场对该股乐观情绪集中，注意追高风险
                  </p>
                )}
                {data.sentiment_score < 0.4 && (
                  <p className="text-xs text-green-400">
                    情绪显著看空 — 市场悲观情绪浓厚，关注是否超卖
                  </p>
                )}
                {data.sentiment_score >= 0.4 && data.sentiment_score <= 0.6 && (
                  <p className="text-xs text-gray-400">
                    情绪中性 — 市场对该股看法分歧不大，趋势不明朗
                  </p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MiniCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-dark-800 rounded-lg border border-dark-600 p-3">
      <p className="text-[11px] text-gray-500">{label}</p>
      <p className="text-xl font-bold mt-1" style={{ color }}>{value}</p>
    </div>
  );
}
