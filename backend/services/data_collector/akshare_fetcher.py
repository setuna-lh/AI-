"""
A股行情数据采集器，基于 akshare 获取 K 线、实时行情、股票列表等。
"""
import asyncio
from datetime import datetime, timedelta
from typing import Optional
import pandas as pd
from loguru import logger
from sqlalchemy import select
from backend.models.database import async_session
from backend.models.models import StockInfo, MarketData


class AKShareFetcher:
    """akshare 行情数据获取器"""

    @staticmethod
    async def fetch_all_stocks() -> list[dict]:
        """获取全 A 股列表"""
        try:
            import akshare as ak
            df = ak.stock_info_a_code_name()
            stocks = []
            for _, row in df.iterrows():
                stocks.append({
                    "code": str(row["code"]).zfill(6),
                    "name": str(row["name"]),
                    "market": "A"
                })
            logger.info(f"获取 {len(stocks)} 只 A 股信息")
            return stocks
        except Exception as e:
            logger.error(f"获取股票列表失败: {e}")
            return []

    @staticmethod
    async def sync_stock_list():
        """同步股票列表到数据库"""
        stocks = await AKShareFetcher.fetch_all_stocks()
        if not stocks:
            return
        async with async_session() as db:
            for s in stocks:
                result = await db.execute(
                    select(StockInfo).where(StockInfo.code == s["code"])
                )
                existing = result.scalar_one_or_none()
                if not existing:
                    db.add(StockInfo(**s))
            await db.commit()
            logger.info(f"股票列表同步完成: {len(stocks)} 条")

    @staticmethod
    async def fetch_daily_kline(
        code: str, start_date: str, end_date: Optional[str] = None
    ) -> pd.DataFrame:
        """获取个股日 K 线数据"""
        try:
            import akshare as ak
            symbol = code
            if not end_date:
                end_date = datetime.now().strftime("%Y%m%d")
            df = ak.stock_zh_a_hist(
                symbol=symbol, period="daily",
                start_date=start_date, end_date=end_date, adjust="qfq"
            )
            if df.empty:
                logger.warning(f"{code} 无 K 线数据")
                return df
            df = df.rename(columns={
                "日期": "trade_date", "开盘": "open", "最高": "high",
                "最低": "low", "收盘": "close", "成交量": "volume",
                "成交额": "amount", "涨跌幅": "change_pct"
            })
            df["trade_date"] = pd.to_datetime(df["trade_date"])
            return df[["trade_date", "open", "high", "low", "close", "volume", "amount", "change_pct"]]
        except Exception as e:
            logger.error(f"获取 {code} K 线失败: {e}")
            return pd.DataFrame()

    @staticmethod
    async def sync_kline_batch(codes: list[str], days: int = 30):
        """批量同步 K 线并入库"""
        start_date = (datetime.now() - timedelta(days=days)).strftime("%Y%m%d")
        async with async_session() as db:
            for code in codes:
                df = await AKShareFetcher.fetch_daily_kline(code, start_date)
                if df.empty:
                    continue
                for _, row in df.iterrows():
                    md = MarketData(
                        code=code,
                        trade_date=row["trade_date"].to_pydatetime(),
                        open=row["open"], high=row["high"],
                        low=row["low"], close=row["close"],
                        volume=row["volume"], amount=row["amount"],
                        change_pct=row["change_pct"]
                    )
                    db.add(md)
                await asyncio.sleep(0.3)  # rate limit
            await db.commit()
            logger.info(f"K 线批量同步完成: {len(codes)} 只")
