from __future__ import annotations
from typing import List
import os
from ..config import Config

try:
    import openai
except Exception:  # pragma: no cover
    openai = None

try:
    import google.generativeai as genai
except Exception:  # pragma: no cover
    genai = None


CANDIDATE_CATEGORIES = [
    "Work",
    "Personal",
    "Photos",
    "Receipts",
    "Finance",
    "Legal",
    "Education",
    "Health",
    "Travel",
    "Other",
]


def suggest_categories(text: str) -> List[str]:
    sample = (text or "").strip()
    if not sample:
        return ["Other"]

    # OpenAI first
    if Config.OPENAI_API_KEY and openai is not None:
        try:
            client = openai.OpenAI(api_key=Config.OPENAI_API_KEY)
            prompt = (
                "Return up to 5 category names from this list that best describe the content: "
                f"{CANDIDATE_CATEGORIES}. Content: " + sample[:4000]
            )
            resp = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
            )
            text_out = resp.choices[0].message.content
            cats = [c.strip(" -\n\t").split(",")[0] for c in text_out.split("\n")]
            filtered = [c for c in cats if c in CANDIDATE_CATEGORIES]
            return filtered[:5] or ["Other"]
        except Exception as e:
            print(f"OpenAI API error: {e}")

    # Gemini fallback
    if Config.GEMINI_API_KEY and genai is not None:
        try:
            genai.configure(api_key=Config.GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")
            prompt = (
                "Return up to 5 categories from this list that best describe the content: "
                f"{CANDIDATE_CATEGORIES}. Content: " + sample[:4000]
            )
            out = model.generate_content(prompt)
            text_out = out.text or ""
            cats = [c.strip(" -\n\t").split(",")[0] for c in text_out.split("\n")]
            filtered = [c for c in cats if c in CANDIDATE_CATEGORIES]
            return filtered[:5] or ["Other"]
        except Exception as e:
            print(f"Gemini API error: {e}")

    # Heuristic fallback
    s = sample.lower()
    heur = []
    if any(k in s for k in ["invoice", "receipt", "payment", "balance", "bill", "statement"]):
        heur.append("Finance")
    if any(k in s for k in ["passport", "visa", "itinerary", "flight", "hotel", "travel"]):
        heur.append("Travel")
    if any(k in s for k in ["assignment", "course", "grade", "lecture", "homework", "exam"]):
        heur.append("Education")
    if any(k in s for k in ["doctor", "prescription", "medical", "lab", "health", "medicine"]):
        heur.append("Health")
    if any(k in s for k in ["contract", "agreement", "nda", "legal", "terms", "policy"]):
        heur.append("Legal")
    if any(k in s for k in ["work", "job", "meeting", "project", "business"]):
        heur.append("Work")
    if any(k in s for k in ["photo", "image", "picture", "selfie", "family"]):
        heur.append("Photos")
    if not heur:
        heur.append("Other")
    return heur[:5]
