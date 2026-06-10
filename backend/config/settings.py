from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    app_name: str = "AI 量化情绪分析系统"
    debug: bool = True
    
    # Database
    database_url: str = "sqlite+aiosqlite:///./data/sentiment.db"
    
    # OpenAI
    openai_api_key: str = ""
    openai_model: str = "gpt-4o"
    openai_max_tokens: int = 500
    openai_temperature: float = 0.3
    
    # Data collection
    collection_interval_minutes: int = 30
    max_news_per_stock: int = 20
    
    # Sentiment
    sentiment_lookback_days: int = 5
    sentiment_batch_size: int = 10
    
    # Strategy
    top_n_stocks: int = 20
    rebalance_frequency: str = "daily"
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

@lru_cache()
def get_settings() -> Settings:
    return Settings()
