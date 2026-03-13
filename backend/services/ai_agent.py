import json
import requests
from bs4 import BeautifulSoup
from typing import TypedDict, Annotated
from langgraph.graph import StateGraph, END
from langchain_groq import ChatGroq
from backend.core.config import settings

# --- 1. Define the State ---
class AgentState(TypedDict):
    url: str
    headline: str
    raw_text: str
    summary: str
    thumbnail_url: str
    status: str

# --- 2. Initialize LLM ---
llm = ChatGroq(
    temperature=0, 
    model="llama-3.1-8b-instant", 
    api_key=settings.GROQ_API_KEY
)

# --- 3. Define Nodes ---

def scrape_content(state: AgentState):
    """
    Scrapes the text content from the given URL.
    """
    print(f"[*] Scraping URL: {state['url']}")
    try:
        response = requests.get(state["url"], timeout=10)
        response.raise_for_status()
        soup = BeautifulSoup(response.content, 'html.parser')
        
        # Extract text from paragraphs
        paragraphs = soup.find_all('p')
        text = " ".join([p.get_text() for p in paragraphs])
        
        # Limit text length to avoid token limits
        safe_text = text[:8000] if len(text) > 8000 else text
        
        # If no text found, fallback
        if not safe_text.strip():
            safe_text = "No content could be extracted from this URL."
            
        return {"raw_text": safe_text, "status": "scraped"}
    except Exception as e:
        print(f"[-] Scraping Failed: {e}")
        return {"raw_text": f"Scraping Failed: {e}", "status": "failed"}

def summarize_article(state: AgentState):
    """
    Uses Groq LLM to generate a headline and a 60-word summary.
    """
    print("[*] Summarizing Article...")
    if state["status"] == "failed":
         return {"headline": "Error", "summary": "Could not summarize due to scraping failure."}

    prompt = f"""
    You are an expert news editor. Your task is to process the following raw scraped article text.
    1. Extract a short, punchy, click-worthy headline.
    2. Write an extremely concise summary of the core facts in EXACTLY 60 words or less.
    
    Raw Article Text:
    {state['raw_text']}
    
    Respond STRICTLY in JSON format with two keys: "headline" and "summary". Do not output any markdown formatting like ```json.
    """

    try:
        response = llm.invoke(prompt)
        content = response.content.strip()
        
        # Clean up any potential markdown ticks if the LLM ignores instructions
        if content.startswith("```json"):
            content = content[7:-3].strip()
        elif content.startswith("```"):
            content = content[3:-3].strip()
            
        parsed = json.loads(content)
        return {"headline": parsed.get("headline", state['headline']), "summary": parsed.get("summary", "Failed to generate summary."), "status": "completed"}
    except Exception as e:
        print(f"[-] Summarization Failed: {e}")
        return {"headline": state['headline'], "summary": "LLM failed to generate a summary.", "status": "failed"}

# --- 4. Build the Graph ---
workflow = StateGraph(AgentState)

workflow.add_node("scraper", scrape_content)
workflow.add_node("summarizer", summarize_article)

workflow.set_entry_point("scraper")
workflow.add_edge("scraper", "summarizer")
workflow.add_edge("summarizer", END)

# Compile into a runnable app
app = workflow.compile()

def process_news_article(url: str, title: str, thumbnail_url: str):
    """
    Main entry point for the Celery worker to process an article via LangGraph.
    """
    initial_state = {
        "url": url,
        "headline": title,
        "raw_text": "",
        "summary": "",
        "thumbnail_url": thumbnail_url,
        "status": "started"
    }
    
    print(f"\n[>>>] Starting AI Pipeline for: {title}")
    result = app.invoke(initial_state)
    print(f"[<<<] Pipeline Finished. Final Status: {result['status']}")
    print(f"   -> Headline: {result['headline']}")
    print(f"   -> Summary: {result['summary'][:100]}...\n")
    return result

if __name__ == "__main__":
    # Isolated test script
    test_url = "https://www.bbc.com/news/world-middle-east-68698574"
    process_news_article(test_url, "BBC Test Headline", "http://example.com/thumb.jpg")
