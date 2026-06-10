"""
新闻舆情采集器：东方财富新闻、个股公告等。
"""
import asyncio
from datetime import datetime, timedelta
from typing import Optional
from loguru import logger
from sqlalchemy import select
from backend.models.database import async_session
from backend.models.models import NewsArticle


class NewsFetcher:
    """新闻舆情采集器"""

    @staticmethod
    async def fetch_eastmoney_news(
        code: str, days: int = 7, limit: int = 50
    ) -> list[dict]:
        """从东方财富获取个股相关新闻"""
        try:
            import akshare as ak
            stock_code = code
            df = ak.stock_news_em(symbol=stock_code)
            if df.empty:
                return []
            df = df.head(limit)
            news_list = []
            for _, row in df.iterrows():
                news_list.append({
                    "code": code,
                    "title": str(row.get("标题", "")),
                    "content": str(row.get("内容", "")),
                    "source": "东方财富",
                    "url": str(row.get("新闻链接", "")),
                    "publish_time": datetime.now()
                })
            logger.info(f"{code} 获取 {len(news_list)} 条东方财富新闻")
            return news_list
        except Exception as e:
            logger.error(f"获取 {code} 东方财富新闻失败: {e}")
            return []

    @staticmethod
    async def fetch_stock_notices(
        code: str, days: int = 30, limit: int = 50
    ) -> list[dict]:
        """获取个股公告"""
        try:
            import akshare as ak
            df = ak.stock_notice_report(symbol=code)
            if df.empty:
                return []
            df = df.head(limit)
            notices = []
            for _, row in df.iterrows():
                notices.append({
                    "code": code,
                    "title": str(row.get("公告标题", "")),
                    "content": str(row.get("公告内容", "")),
                    "source": "个股公告",
                    "url": "",
                    "publish_time": datetime.now()
                })
            logger.info(f"{code} 获取 {len(notices)} 条公告")
            return notices
        except Exception as e:
            logger.error(f"获取 {code} 公告失败: {e}")
            return []

    @staticmethod
    async def sync_news_batch(codes: list[str], days: int = 7):
        """批量采集新闻并入库"""
        async with async_session() as db:
            for code in codes:
                news_list = await NewsFetcher.fetch_eastmoney_news(code, days)
                for n in news_list:
                    existing = await db.execute(
                        select(NewsArticle).where(
                            NewsArticle.code == n["code"],
                            NewsArticle.title == n["title"]
                        )
                    )
                    if existing.scalar_one_or_none():
                        continue
                    db.add(NewsArticle(**n))
                await asyncio.sleep(0.3)
            await db.commit()
            logger.info(f"新闻批量采集完成: {len(codes)} 只")

    @staticmethod
    async def get_unanalyzed_news(limit: int = 100) -> list[NewsArticle]:
        """获取尚未做情绪分析的新闻"""
        async with async_session() as db:
            from backend.models.models import SentimentResult
            result = await db.execute(
                select(NewsArticle).outerjoin(
                    SentimentResult, NewsArticle.id == SentimentResult.news_id
                ).where(SentimentResult.id.is_(None)).limit(limit)
            )
            return list(result.scalars().all())
