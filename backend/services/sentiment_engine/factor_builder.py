"""
情绪因子计算器：将情绪分析结果合成为量化因子。
"""
from datetime import datetime, timedelta
import numpy as np
from loguru import logger
from sqlalchemy import select, func
from backend.models.database import async_session
from backend.models.models import SentimentResult, SentimentFactor, MarketData


class FactorBuilder:
    """情绪因子构建器"""

    @staticmethod
    async def calc_stock_sentiment_factor(
        code: str, lookback_days: int = 7
    ) -> Optional[dict]:
        """计算单只股票的情绪因子"""
        cutoff = datetime.now() - timedelta(days=lookback_days)
        async with async_session() as db:
            result = await db.execute(
                select(SentimentResult).where(
                    SentimentResult.code == code,
                    SentimentResult.analyzed_at >= cutoff
                )
            )
            sentiments = result.scalars().all()
            if not sentiments:
                return None

            scores = []
            bullish_count = bearish_count = neutral_count = 0
            total_confidence = 0

            for s in sentiments:
                # 按置信度加权
                weight = s.confidence if s.confidence else 1.0
                scores.append(s.score * weight)
                total_confidence += weight

                if s.sentiment == "bullish":
                    bullish_count += 1
                elif s.sentiment == "bearish":
                    bearish_count += 1
                else:
                    neutral_count += 1

            n = len(sentiments)
            sentiment_score = np.mean(scores) if scores else 0.5
            bullish_ratio = bullish_count / n
            bearish_ratio = bearish_count / n
            neutral_ratio = neutral_count / n

            # 计算情绪动量：比较最近 3 天 vs 前 3 天
            recent_cutoff = datetime.now() - timedelta(days=3)
            recent_scores = [
                s.score * (s.confidence or 1.0)
                for s in sentiments
                if s.analyzed_at >= recent_cutoff
            ]
            early_scores = [
                s.score * (s.confidence or 1.0)
                for s in sentiments
                if s.analyzed_at < recent_cutoff
            ]
            if early_scores and recent_scores:
                momentum = np.mean(recent_scores) - np.mean(early_scores)
            else:
                momentum = 0.0

            # 异常检测：超出均值 2 个标准差
            std = np.std(scores) if len(scores) > 1 else 0
            mean_score = np.mean(scores)
            anomaly_flag = 1 if abs(sentiment_score - mean_score) > (2 * std + 0.1) else 0

            return {
                "code": code,
                "calc_date": datetime.now(),
                "sentiment_score": round(float(sentiment_score), 4),
                "bullish_ratio": round(bullish_ratio, 4),
                "bearish_ratio": round(bearish_ratio, 4),
                "neutral_ratio": round(neutral_ratio, 4),
                "news_count": n,
                "sentiment_momentum": round(float(momentum), 4),
                "anomaly_flag": anomaly_flag
            }

    @staticmethod
    async def build_all_factors(codes: list[str]) -> int:
        """为所有关注股票计算并存储情绪因子"""
        count = 0
        async with async_session() as db:
            for code in codes:
                factor_data = await FactorBuilder.calc_stock_sentiment_factor(code)
                if not factor_data:
                    continue
                db.add(SentimentFactor(**factor_data))
                count += 1
            await db.commit()
        logger.info(f"情绪因子计算完成: {count} 只股票")
        return count

    @staticmethod
    async def get_top_sentiment_stocks(
        limit: int = 10, ascending: bool = False
    ) -> list[dict]:
        """获取情绪得分排名前 N 的股票"""
        async with async_session() as db:
            subq = (
                select(
                    SentimentFactor.code,
                    func.max(SentimentFactor.calc_date).label("max_date")
                )
                .group_by(SentimentFactor.code)
                .subquery()
            )
            result = await db.execute(
                select(SentimentFactor).join(
                    subq,
                    (SentimentFactor.code == subq.c.code)
                    & (SentimentFactor.calc_date == subq.c.max_date)
                ).order_by(
                    SentimentFactor.sentiment_score.desc()
                    if not ascending
                    else SentimentFactor.sentiment_score.asc()
                ).limit(limit)
            )
            factors = result.scalars().all()
            return [
                {
                    "code": f.code,
                    "sentiment_score": f.sentiment_score,
                    "bullish_ratio": f.bullish_ratio,
                    "bearish_ratio": f.bearish_ratio,
                    "news_count": f.news_count,
                    "momentum": f.sentiment_momentum,
                    "anomaly": f.anomaly_flag
                }
                for f in factors
            ]

    @staticmethod
    async def get_market_sentiment_index() -> dict:
        """计算全市场情绪指数"""
        async with async_session() as db:
            subq = (
                select(
                    SentimentFactor.code,
                    func.max(SentimentFactor.calc_date).label("max_date")
                )
                .group_by(SentimentFactor.code)
                .subquery()
            )
            result = await db.execute(
                select(SentimentFactor).join(
                    subq,
                    (SentimentFactor.code == subq.c.code)
                    & (SentimentFactor.calc_date == subq.c.max_date)
                )
            )
            factors = result.scalars().all()
            if not factors:
                return {"market_sentiment": 0.5, "stock_count": 0}

            scores = [f.sentiment_score for f in factors]
            return {
                "market_sentiment": round(float(np.mean(scores)), 4),
                "market_sentiment_median": round(float(np.median(scores)), 4),
                "bullish_pct": round(
                    sum(1 for f in factors if f.sentiment_score > 0.6) / len(factors), 4
                ),
                "bearish_pct": round(
                    sum(1 for f in factors if f.sentiment_score < 0.4) / len(factors), 4
                ),
                "stock_count": len(factors)
            }
