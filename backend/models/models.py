from sqlalchemy import Column, Integer, String, Float, DateTime, Text, JSON
from sqlalchemy.orm import declarative_base
from datetime import datetime
from backend.models.database import Base

class StockInfo(Base):
    __tablename__ = "stock_info"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(10), unique=True, nullable=False, index=True)
    name = Column(String(50), nullable=False)
    market = Column(String(10), default="A")
    industry = Column(String(50))
    list_date = Column(DateTime)
    created_at = Column(DateTime, default=datetime.now)

class MarketData(Base):
    __tablename__ = "market_data"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(10), nullable=False, index=True)
    trade_date = Column(DateTime, nullable=False)
    open = Column(Float)
    high = Column(Float)
    low = Column(Float)
    close = Column(Float)
    volume = Column(Float)
    amount = Column(Float)
    change_pct = Column(Float)
    created_at = Column(DateTime, default=datetime.now)

class NewsArticle(Base):
    __tablename__ = "news_articles"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(10), index=True)
    title = Column(String(500), nullable=False)
    content = Column(Text)
    source = Column(String(50))
    url = Column(String(500))
    publish_time = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.now)

class SentimentResult(Base):
    __tablename__ = "sentiment_results"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(10), nullable=False, index=True)
    news_id = Column(Integer, index=True)
    sentiment = Column(String(20))
    score = Column(Float)
    confidence = Column(Float)
    key_topics = Column(JSON)
    summary = Column(Text)
    model_used = Column(String(50))
    analyzed_at = Column(DateTime, default=datetime.now)

class SentimentFactor(Base):
    __tablename__ = "sentiment_factors"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(10), nullable=False, index=True)
    calc_date = Column(DateTime, nullable=False)
    sentiment_score = Column(Float)
    bullish_ratio = Column(Float)
    bearish_ratio = Column(Float)
    news_count = Column(Integer)
    sentiment_momentum = Column(Float)
    anomaly_flag = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.now)

class TradingSignal(Base):
    __tablename__ = "trading_signals"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(10), nullable=False, index=True)
    signal_type = Column(String(20))
    strength = Column(Float)
    reason = Column(Text)
    signal_date = Column(DateTime, nullable=False)
    is_executed = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.now)

class BacktestResult(Base):
    __tablename__ = "backtest_results"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    strategy_name = Column(String(100), nullable=False)
    start_date = Column(DateTime, nullable=False)
    end_date = Column(DateTime, nullable=False)
    total_return = Column(Float)
    annual_return = Column(Float)
    sharpe_ratio = Column(Float)
    max_drawdown = Column(Float)
    win_rate = Column(Float)
    params = Column(JSON)
    equity_curve = Column(JSON)
    created_at = Column(DateTime, default=datetime.now)
