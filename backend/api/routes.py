from fastapi import APIRouter, Query
from typing import Optional
from datetime import datetime, timedelta

from backend.services.data_collector.akshare_fetcher import AKShareFetcher
from backend.services.data_collector.news_fetcher import NewsFetcher
from backend.services.sentiment_engine.openai_analyzer import OpenAISentimentAnalyzer
from backend.services.sentiment_engine.factor_builder import FactorBuilder
from backend.services.quant_strategy.sentiment_strategy import SentimentStrategy
from backend.services.backtest.backtest_runner import BacktestRunner

router = APIRouter(prefix="/api/v1", tags=["API"])


# ── 数据采集 ──────────────────────────────────────

@router.post("/data/sync/stocks")
async def sync_stock_list():
    """同步全 A 股列表"""
    await AKShareFetcher.sync_stock_list()
    return {"status": "ok", "message": "股票列表同步完成"}


@router.post("/data/sync/kline")
async def sync_kline(
    codes: str = Query(..., description="股票代码, 逗号分隔"),
    days: int = Query(30, description="回溯天数")
):
    """同步 K 线数据"""
    code_list = [c.strip() for c in codes.split(",") if c.strip()]
    await AKShareFetcher.sync_kline_batch(code_list, days)
    return {"status": "ok", "message": f"已同步 {len(code_list)} 只股票 K 线"}


@router.post("/data/sync/news")
async def sync_news(
    codes: str = Query(..., description="股票代码, 逗号分隔"),
    days: int = Query(7, description="回溯天数")
):
    """同步新闻数据"""
    code_list = [c.strip() for c in codes.split(",") if c.strip()]
    await NewsFetcher.sync_news_batch(code_list, days)
    return {"status": "ok", "message": f"已采集 {len(code_list)} 只股票新闻"}


# ── 情绪分析 ──────────────────────────────────────

@router.post("/sentiment/analyze")
async def run_sentiment_analysis():
    """对未分析的新闻执行情绪分析"""
    analyzer = OpenAISentimentAnalyzer()
    await analyzer.analyze_all_unanalyzed()
    return {"status": "ok", "message": "情绪分析完成"}


@router.post("/sentiment/build-factors")
async def build_sentiment_factors(
    codes: Optional[str] = Query(None, description="股票代码, 逗号分隔, 不传则全量")
):
    """计算情绪因子"""
    if codes:
        code_list = [c.strip() for c in codes.split(",") if c.strip()]
    else:
        code_list = []  # 可实现全量获取
    count = await FactorBuilder.build_all_factors(code_list)
    return {"status": "ok", "factors_built": count}


@router.get("/sentiment/market-index")
async def get_market_sentiment():
    """全市场情绪指数"""
    return await FactorBuilder.get_market_sentiment_index()


@router.get("/sentiment/top")
async def get_top_sentiment(
    limit: int = Query(10, ge=1, le=100),
    ascending: bool = Query(False)
):
    """情绪排名前/后 N"""
    return await FactorBuilder.get_top_sentiment_stocks(limit, ascending)


@router.get("/sentiment/stock/{code}")
async def get_stock_sentiment(code: str):
    """单只股票情绪因子"""
    factor = await FactorBuilder.calc_stock_sentiment_factor(code)
    if not factor:
        return {"code": code, "message": "无情绪数据"}
    return factor


# ── 交易信号 ──────────────────────────────────────

@router.post("/signals/generate")
async def generate_signals(
    top_n: int = Query(10, description="选取前 N 只多/空股票")
):
    """生成交易信号"""
    signals = await SentimentStrategy.generate_signals(top_n=top_n)
    return {"status": "ok", "signals_count": len(signals)}


@router.get("/signals/recent")
async def get_recent_signals(days: int = Query(7)):
    """近期交易信号"""
    return await SentimentStrategy.get_recent_signals(days)


@router.get("/signals/anomaly")
async def get_anomaly_alerts():
    """情绪异常告警"""
    return await SentimentStrategy.get_anomaly_alerts()


# ── 回测 ──────────────────────────────────────────

@router.post("/backtest/run")
async def run_backtest(
    start_date: str = Query(..., description="开始日期 YYYY-MM-DD"),
    end_date: str = Query(..., description="结束日期 YYYY-MM-DD"),
    top_n: int = Query(10, description="多空各选 top N")
):
    """运行回测"""
    result = await BacktestRunner.run_simple_long_short(start_date, end_date, top_n)
    return result


@router.get("/backtest/history")
async def get_backtest_history(limit: int = Query(10)):
    """回测历史"""
    return await BacktestRunner.get_recent_backtests(limit)


# ── 健康检查 ──────────────────────────────────────

@router.get("/health")
async def health():
    return {"status": "ok", "app": "AI 量化情绪分析系统"}
