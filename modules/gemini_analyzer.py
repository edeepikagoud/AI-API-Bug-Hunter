import os

from google import genai
from google.genai import types


def analyze_bugs(
    bug_results,
    status_code,
    response_time,
    method="",
    url=""
):

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:

        return {
            "success": False,
            "analysis": (
                "Gemini API key is not configured. "
                "Please configure GEMINI_API_KEY."
            )
        }

    try:

        client = genai.Client(api_key=api_key)

        prompt = f"""
You are an expert API testing assistant.

Analyze the following API test result.

API URL: {url}
HTTP Method: {method}
HTTP Status Code: {status_code}
Response Time: {response_time} ms

Detected Issues:
{bug_results}

Give a professional and easy-to-understand analysis.

Use these headings:

1. OVERALL API TESTING RESULT

2. WHAT IS THE ERROR?

3. POSSIBLE CAUSE

4. RECOMMENDED SOLUTION

5. PREVENTION TIPS

Explain each section clearly.

If the status code is 404, explain that the server
was reached but the requested endpoint or resource
was not found.

Do not invent information.
"""

        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.2
            )
        )

        analysis_text = (response.text or "").strip()

        if not analysis_text:
            analysis_text = "Gemini returned an empty analysis."

        return {
            "success": True,
            "analysis": analysis_text
        }

    except Exception as exc:

        return {
            "success": False,
            "analysis": f"AI analysis failed: {exc}"
        }
