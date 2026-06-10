import { useEffect, useState } from 'react';
import { Bell, AlertTriangle, ArrowUp, ArrowDown, RefreshCw } from 'lucide-react';
import { api } from '../api';

interface Signal {
  code: string;
  signal_type: string;
  strength: number;
  reason: string;
  signal_date: string;
}

interface Anomaly {
  code: string;
  sentiment_score: number;
  momentum: number;
  calc_date: string;
}

export default function SignalCenter() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [anomalies, setAnomalies] = useState<Anomaly[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sig, ano] = await Promise.all([
        api.getRecentSignals(7),
        api.getAnomalyAlerts(),
      ]);
      setSignals(sig);
      setAnomalies(ano);
    } catch { /* noop */ }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleGenerate = async () => {
    await api.generateSignals(10);
    await fetchData();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">信号中心</h2>
          <p className="text-xs text-gray-500 mt-1">交易信号 & 情绪异常告警</p>
        </div>
        <button
          onClick={handleGenerate}
          className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-xs rounded-md transition-colors"
        >
          <RefreshCw className="w-3 h-3" />
          生成信号
        </button>
      </div>

      {loading ? (
        <div className="text-gray-500 text-sm">加载中...</div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {/* Signals */}
          <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
            <div className="flex items-center gap-2 mb-4">
              <Bell className="w-4 h-4 text-blue-400" />
              <h3 className="text-sm font-medium">近期交易信号</h3>
            </div>
            {signals.length === 0 ? (
              <p className="text-gray-500 text-sm py-8 text-center">暂无信号</p>
            ) : (
              <div className="space-y-2">
                {signals.map((s, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-dark-700/50 rounded-md">
                    <div className="mt-0.5">
                      {s.signal_type === 'LONG' ? (
                        <ArrowUp className="w-4 h-4 text-red-400" />
                      ) : (
                        <ArrowDown className="w-4 h-4 text-green-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-medium">{s.code}</span>
                        <span className={`text-[11px] px-1.5 py-0.5 rounded ${
                          s.signal_type === 'LONG'
                            ? 'bg-red-600/20 text-red-400'
                            : 'bg-green-600/20 text-green-400'
                        }`}>
                          {s.signal_type}
                        </span>
                        <span className="text-[11px] text-gray-500">
                          强度 {(s.strength * 100).toFixed(0)}%
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mt-1 truncate">{s.reason}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Anomalies */}
          <div className="bg-dark-800 rounded-lg border border-dark-600 p-4">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-4 h-4 text-yellow-400" />
              <h3 className="text-sm font-medium">情绪异常告警</h3>
            </div>
            {anomalies.length === 0 ? (
              <div className="text-gray-500 text-sm py-8 text-center">
                <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-gray-600" />
                当前无异常告警
              </div>
            ) : (
              <div className="space-y-2">
                {anomalies.map((a, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-yellow-600/10 border border-yellow-600/30 rounded-md">
                    <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-medium">{a.code}</span>
                        <span className="text-[11px] text-yellow-400">
                          情绪 {(a.sentiment_score * 100).toFixed(0)}%
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 mt-0.5">
                        动量 {a.momentum.toFixed(3)} · {a.calc_date?.slice(0, 10)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
