"""
情绪分析引擎：基于 OpenAI API 的结构化情绪提取。
"""
import asyncio
import json
from datetime import datetime
from typing import Optional
from openai import AsyncOpenAI
from loguru import logger
from backend.config.settings import get_settings
from backend.models.database import async_session
from backend.models.models import NewsArticle, SentimentResult

settings = get_settings()

SENTIMENT_PROMPT = """你是一个专业的 A 股市场情绪分析师。请对以下财经新闻/公告进行情绪分析，以 JSON 格式返回结果。

分析规则：
- bullish: 看多情绪程度 (0-1)，利好消息、业绩预增、政策利好等
- bearish: 看空情绪程度 (0-1)，利空消息、业绩下滑、监管处罚等
- neutral: 中性情绪程度 (0-1)，纯事实陈述、无明确倾向
- 三个分数之和应为 1.0

返回格式（仅返回 JSON，不要其他内容）：
{
  "sentiment": "bullish|bearish|neutral",
  "score": 0.0-1.0,
  "confidence": 0.0-1.0,
  "bullish_score": 0.0-1.0,
  "bearish_score": 0.0-1.0,
  "neutral_score": 0.0-1.0,
  "key_topics": ["关键词1", "关键词2"],
  "summary": "一句话总结情绪判断理由，中文"
}

新闻标题：{title}
新闻内容：{content}
所属股票代码：{code}
"""


class OpenAISentimentAnalyzer:
    """OpenAI 情绪分析器"""

    def __init__(self):
        self.client = AsyncOpenAI(
            api_key=settings.openai_api_key,
            base_url=settings.openai_base_url if hasattr(settings, "openai_base_url") else None
        )
        self.model = settings.openai_model

    async def analyze_single(
        self, code: str, title: str, content: str
    ) -> Optional[dict]:
        """分析单条新闻的情绪"""
        if not settings.openai_api_key:
            logger.warning("OpenAI API Key 未配置，跳过情绪分析")
            return None

        prompt = SENTIMENT_PROMPT.format(
            title=title, content=content[:2000], code=code
        )
        try:
            response = await self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                max_tokens=settings.openai_max_tokens,
                temperature=settings.openai_temperature,
                response_format={"type": "json_object"}
            )
            result_text = response.choices[0].message.content
            result = json.loads(result_text)
            result["model_used"] = self.model
            return result
        except json.JSONDecodeError:
            logger.error(f"OpenAI 返回格式错误: {result_text[:200]}")
            return None
        except Exception as e:
            logger.error(f"OpenAI 请求失败: {e}")
            return None

    async def analyze_batch(
        self, news_list: list[NewsArticle], concurrency: int = 5
    ) -> int:
        """批量分析新闻情绪并入库"""
        if not news_list:
            return 0

        semaphore = asyncio.Semaphore(concurrency)

        async def process_one(news: NewsArticle):
            async with semaphore:
                result = await self.analyze_single(
                    news.code, news.title, news.content or ""
                )
                if not result:
                    return
                async with async_session() as db:
                    sr = SentimentResult(
                        code=news.code,
                        news_id=news.id,
                        sentiment=result.get("sentiment", "neutral"),
                        score=result.get("score", 0.5),
                        confidence=result.get("confidence", 0.5),
                        key_topics=result.get("key_topics", []),
                        summary=result.get("summary", ""),
                        model_used=result.get("model_used", settings.openai_model)
                    )
                    db.add(sr)
                    await db.commit()

        tasks = [process_one(news) for news in news_list]
        await asyncio.gather(*tasks)
        logger.info(f"批量情绪分析完成: {len(news_list)} 条")
        return len(news_list)

    async def analyze_all_unanalyzed(self):
        """分析所有未处理的新闻"""
        from backend.services.data_collector.news_fetcher import NewsFetcher
        news = await NewsFetcher.get_unanalyzed_news(limit=200)
        if news:
            await self.analyze_batch(news)
        else:
            logger.info("没有待分析的新闻")
