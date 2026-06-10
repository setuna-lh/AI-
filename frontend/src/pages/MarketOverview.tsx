import { useEffect, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import { TrendingUp, TrendingDown, BarChart3, Newspaper } from 'lucide-react';
import { api } from '../api';

interface MarketIndex {
  market_sentiment: number;
  bullish_pct: number;
  bearish_pct: number;
  stock_count: number;
}

interface TopStock {
  code: string;
  sentiment_score: number;
  bullish_ratio: number;
  bearish_ratio: number;
  news_count: number;
  momentum: number;
  anomaly: number;
}

export default function MarketOverview() {
  const [index, setIndex] = useState<MarketIndex | null>(null);
  const [topStocks, setTopStocks] = useState<TopStock[]>([]);
  const [bottomStocks, setBottomStocks] = useState<TopStock[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getMarketIndex(),
      api.getTopSentiment(10, false),
      api.getTopSentiment(10, true),
    ]).then(([idx, top, bottom]) => {
      setIndex(idx);
      setTopStocks(top);
      setBottomStocks(bottom);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 text-sm">
        加载中...
      </div>
    );
  }

  const gaugeColor = index
    ? index.market_sentiment > 0.6 ? '#ef4444'
      : index.market_sentiment < 0.4 ? '#22c55e'
      : '#6b7280'
    : '#6b7280';

  const gaugeOption = {
    series: [{
      type: 'gauge',
      startAngle: 210,
      endAngle: -30,
      center: ['50%', '55%'],
      radius: '90%',
      min: 0,
      max: 1,
      axisLine: {
        lineStyle: {
          width: 20,
          color: [
            [0.3, '#22c55e'],
            [0.7, '#6b7280'],
            [1, '#ef4444'],
          ]
        }
      },
      pointer: { length: '70%', width: 6, itemStyle: { color: gaugeColor } },
      axisTick: { distance: -20, length: 6, lineStyle: { color: '#999', width: 1 } },
      splitLine: { distance: -24, length: 14, lineStyle: { color: '#999', width: 2 } },
      axisLabel: { color: '#999', distance: 30, fontSize: 10, formatter: (v: number) => v.toFixed(1) },
      detail: {
        valueAnimation: true,
        formatter: '{value}',
        color: '#e5e7eb',
        fontSize: 32,
        fontWeight: 'bold',
        offsetCenter: [0, '65%']
      },
      data: [{ value: index?.market_sentiment ?? 0.5 }]
    }]
  };

  const barOption = {
    tooltip: { trigger: 'axis' },
    grid: { left: 50, right: 20, top: 10, bottom: 30 },
    xAxis: {
      type: 'category',
      data: topStocks.map(s => s.code),
      axisLabel: { color: '#999', fontSize: 10 }
    },
    yAxis: {
      type: 'value', min: 0, max: 1,
      axisLabel: { color: '#999', fontSize: 10 },
      splitLine: { lineStyle: { color: '#252836' } }
    },
    series: [
      {
        name: '情绪得分',
        type: 'bar',
        data: topStocks.map(s => s.sentiment_score),
        itemStyle: {
          color: (p: { dataIndex: number }) =>
            topStocks[p.dataIndex]?.sentiment_score > 0.6 ? '#ef4444' : '#f59e0b'
        },
        barWidth: 16,
      }
    ]
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">市场情绪总览</h2>
          <p className="text-xs text-gray-500 mt-1">
            A 股全市场情绪指数 · 覆盖 {index?.stock_count ?? 0} 只股票
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={async () => {
              await api.syncStocks();
              await api.syncKline('000001,000002', 7);
              await api.syncNews('000001,000002', 7);
            }}
            className="px-3 py-1.5 text-xs bg-dark-700 hover:bg-dark-600 rounded-md transition-colors"
          >
            同步数据
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        <KPICard
          label="市场情绪指数"
          value={index ? (index.market_sentiment * 100).toFixed(1) + '%' : '-'}
          icon={BarChart3}
          color={gaugeColor}
        />
        <KPICard
          label="看多占比"
          value={index ? (index.bullish_pct * 100).toFixed(1) + '%' : '-'}
          icon={TrendingUp}
          color="#ef4444"
        />
        <KPICard
          label="看空占比"
          value={index ? (index.bearish_pct * 100).toFixed(1) + '%' : '-'}
          icon={TrendingDown}
          color="#22c55e"
        />
        <KPICard
          label="覆盖股票数"
          value={String(index?.stock_count ?? '-')}
          icon={Newspaper}
          color="#3b82f6"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
          <h3 className="text-sm font-medium mb-4">市场情绪仪表盘</h3>
          <ReactECharts option={gaugeOption} style={{ height: 280 }} />
        </div>
        <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
          <h3 className="text-sm font-medium mb-4">Top 10 情绪得分</h3>
          {topStocks.length > 0 ? (
            <ReactECharts option={barOption} style={{ height: 280 }} />
          ) : (
            <div className="text-gray-500 text-sm text-center py-20">暂无数据</div>
          )}
        </div>
      </div>

      {/* Stock Tables */}
      <div className="grid grid-cols-2 gap-4">
        <StockTable title="看多 TOP 10" stocks={topStocks} type="bullish" />
        <StockTable title="看空 TOP 10" stocks={bottomStocks} type="bearish" />
      </div>
    </div>
  );
}

function KPICard({ label, value, color, icon: Icon }: {
  label: string; value: string; color: string; icon: React.FC<{ className?: string }>;
}) {
  return (
    <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500">{label}</p>
        <Icon className="w-4 h-4" style={{ color }} />
      </div>
      <p className="text-2xl font-bold mt-2" style={{ color }}>{value}</p>
    </div>
  );
}

function StockTable({ title, stocks, type }: {
  title: string; stocks: TopStock[]; type: 'bullish' | 'bearish';
}) {
  return (
    <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
      <h3 className="text-sm font-medium mb-3">{title}</h3>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-gray-500 border-b border-dark-600">
            <th className="text-left pb-2">代码</th>
            <th className="text-right pb-2">情绪得分</th>
            <th className="text-right pb-2">看多比</th>
            <th className="text-right pb-2">消息数</th>
            <th className="text-right pb-2">动量</th>
          </tr>
        </thead>
        <tbody>
          {stocks.map(s => (
            <tr key={s.code} className="border-b border-dark-700/50 hover:bg-dark-700/30">
              <td className="py-2 font-mono">{s.code}</td>
              <td className="py-2 text-right">
                <span style={{ color: type === 'bullish' ? '#ef4444' : '#22c55e' }}>
                  {(s.sentiment_score * 100).toFixed(1)}%
                </span>
              </td>
              <td className="py-2 text-right text-gray-400">
                {(s.bullish_ratio * 100).toFixed(0)}%
              </td>
              <td className="py-2 text-right text-gray-400">{s.news_count}</td>
              <td className="py-2 text-right">
                <span style={{ color: s.momentum > 0 ? '#ef4444' : '#22c55e' }}>
                  {s.momentum > 0 ? '+' : ''}{s.momentum.toFixed(3)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
