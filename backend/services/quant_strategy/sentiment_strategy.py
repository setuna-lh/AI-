"""
量化策略：基于情绪因子的多空策略。
"""
from datetime import datetime, timedelta
import numpy as np
from loguru import logger
from sqlalchemy import select
from backend.models.database import async_session
from backend.models.models import SentimentFactor, TradingSignal, MarketData


class SentimentStrategy:
    """情绪驱动策略"""

    @staticmethod
    async def generate_signals(
        lookback_days: int = 7, top_n: int = 10
    ) -> list[TradingSignal]:
        """根据情绪因子生成交易信号"""
        from backend.services.sentiment_engine.factor_builder import FactorBuilder

        top_stocks = await FactorBuilder.get_top_sentiment_stocks(limit=top_n)
        bottom_stocks = await FactorBuilder.get_top_sentiment_stocks(
            limit=top_n, ascending=True
        )

        signals = []
        async with async_session() as db:
            # 多头信号：情绪最高
            for stock in top_stocks:
                signal = TradingSignal(
                    code=stock["code"],
                    signal_type="LONG",
                    strength=stock["sentiment_score"],
                    reason=f"情绪得分 {stock['sentiment_score']:.2f}, "
                           f"看多比例 {stock['bullish_ratio']:.2f}, "
                           f"动量 {stock['momentum']:.4f}",
                    signal_date=datetime.now()
                )
                signals.append(signal)
                db.add(signal)

            # 空头信号：情绪最低
            for stock in bottom_stocks:
                signal = TradingSignal(
                    code=stock["code"],
                    signal_type="SHORT",
                    strength=1 - stock["sentiment_score"],
                    reason=f"情绪得分 {stock['sentiment_score']:.2f}, "
                           f"看空比例 {stock['bearish_ratio']:.2f}",
                    signal_date=datetime.now()
                )
                signals.append(signal)
                db.add(signal)

            await db.commit()
        logger.info(f"生成 {len(signals)} 条交易信号")
        return signals

    @staticmethod
    async def get_recent_signals(days: int = 7) -> list[dict]:
        """获取近期信号"""
        cutoff = datetime.now() - timedelta(days=days)
        async with async_session() as db:
            result = await db.execute(
                select(TradingSignal)
                .where(TradingSignal.signal_date >= cutoff)
                .order_by(TradingSignal.signal_date.desc())
            )
            signals = result.scalars().all()
            return [
                {
                    "code": s.code,
                    "signal_type": s.signal_type,
                    "strength": s.strength,
                    "reason": s.reason,
                    "signal_date": s.signal_date.isoformat()
                }
                for s in signals
            ]

    @staticmethod
    async def get_anomaly_alerts() -> list[dict]:
        """获取情绪异常告警"""
        async with async_session() as db:
            result = await db.execute(
                select(SentimentFactor)
                .where(SentimentFactor.anomaly_flag == 1)
                .order_by(SentimentFactor.calc_date.desc())
                .limit(20)
            )
            alerts = result.scalars().all()
            return [
                {
                    "code": a.code,
                    "sentiment_score": a.sentiment_score,
                    "momentum": a.sentiment_momentum,
                    "calc_date": a.calc_date.isoformat()
                }
                for a in alerts
            ]
