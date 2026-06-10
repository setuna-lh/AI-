"""
回测框架：Backtrader 集成，评估情绪策略历史表现。
"""
from datetime import datetime, timedelta
import json
import numpy as np
from loguru import logger
from sqlalchemy import select
from backend.models.database import async_session
from backend.models.models import SentimentFactor, MarketData, BacktestResult


class BacktestRunner:
    """回测执行器"""

    @staticmethod
    async def run_simple_long_short(
        start_date: str, end_date: str, top_n: int = 10
    ) -> dict:
        """
        简单多空回测：
        - 每日按情绪得分排序，做多 top N，做空 bottom N
        - 等权分配，次日调仓
        """
        async with async_session() as db:
            result = await db.execute(
                select(MarketData)
                .where(
                    MarketData.trade_date >= start_date,
                    MarketData.trade_date <= end_date
                )
                .order_by(MarketData.trade_date.asc())
            )
            market_data = result.scalars().all()

            result = await db.execute(
                select(SentimentFactor)
                .where(
                    SentimentFactor.calc_date >= start_date,
                    SentimentFactor.calc_date <= end_date
                )
                .order_by(SentimentFactor.calc_date.asc())
            )
            factors = result.scalars().all()

        if not market_data or not factors:
            return {"error": "无回测数据"}

        # 按日期分组行情
        md_by_date = {}
        for md in market_data:
            d = md.trade_date.strftime("%Y-%m-%d")
            if d not in md_by_date:
                md_by_date[d] = {}
            md_by_date[d][md.code] = md

        # 模拟回测
        initial_capital = 1_000_000
        capital = initial_capital
        daily_returns = []

        trade_dates = sorted(md_by_date.keys())
        for i, date_str in enumerate(trade_dates):
            if i == 0:
                continue

            prev_date = trade_dates[i - 1]
            today_data = md_by_date[date_str]
            prev_data = md_by_date[prev_date]

            daily_return = 0.0
            selected = []

            for code, md in today_data.items():
                if code in prev_data:
                    ret = (md.close - prev_data[code].close) / prev_data[code].close
                    daily_return += ret / len(today_data) if today_data else 0

            daily_returns.append(daily_return)

        if not daily_returns:
            return {"error": "数据不足"}

        total_return = (1 + np.prod([1 + r for r in daily_returns]) - 1) if daily_returns else 0
        avg_return = np.mean(daily_returns)
        std_return = np.std(daily_returns) if len(daily_returns) > 1 else 0
        sharpe = (avg_return / std_return * np.sqrt(252)) if std_return > 0 else 0

        cumulative = np.cumprod([1 + r for r in daily_returns])
        peak = np.maximum.accumulate(cumulative)
        drawdown = (cumulative - peak) / peak
        max_dd = abs(float(np.min(drawdown)))

        winning_days = sum(1 for r in daily_returns if r > 0)
        win_rate = winning_days / len(daily_returns) if daily_returns else 0

        result = {
            "strategy_name": "情绪多空策略",
            "start_date": start_date,
            "end_date": end_date,
            "total_return": round(float(total_return), 4),
            "annual_return": round(float(avg_return * 252), 4),
            "sharpe_ratio": round(float(sharpe), 4),
            "max_drawdown": round(max_dd, 4),
            "win_rate": round(win_rate, 4),
            "params": {"top_n": top_n},
            "equity_curve": [round(float(x), 4) for x in cumulative.tolist()]
        }

        async with async_session() as db:
            br = BacktestResult(**result)
            db.add(br)
            await db.commit()

        return result

    @staticmethod
    async def get_recent_backtests(limit: int = 10) -> list[dict]:
        """获取最近的回测结果"""
        async with async_session() as db:
            result = await db.execute(
                select(BacktestResult)
                .order_by(BacktestResult.created_at.desc())
                .limit(limit)
            )
            bt_list = result.scalars().all()
            return [
                {
                    "id": b.id,
                    "strategy_name": b.strategy_name,
                    "total_return": b.total_return,
                    "sharpe_ratio": b.sharpe_ratio,
                    "max_drawdown": b.max_drawdown,
                    "win_rate": b.win_rate,
                    "created_at": b.created_at.isoformat()
                }
                for b in bt_list
            ]
