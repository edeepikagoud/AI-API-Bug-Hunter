
import os
from google import genai
from dotenv import load_dotenv

# Load API key from .env
load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")

# Initialize Gemini client
client = genai.Client(api_key=API_KEY) if API_KEY else None


def analyze_bugs(bug_results, status_code, response_time):

    if client is None:
        return {
            "success": False,
            "error": "Gemini API key is missing. Check your .env file."
        }

    prompt = f"""
You are an expert API debugging assistant working
inside an intelligent API testing platform.

Analyze the actual API testing information below.

HTTP STATUS CODE: {status_code}
RESPONSE TIME: {response_time} milliseconds

DETECTED BUGS AND CHECK RESULTS:
{bug_results}

Your job is to provide an accurate diagnosis and
practical solutions based ONLY on the supplied data.

Follow this exact format:

1. OVERALL API TESTING RESULT
- State whether the test passed or failed.
- Mention the actual HTTP status code.
- Mention the response time.
- Explain the overall API condition.

2. WHAT IS THE ERROR?
- Identify the exact detected issue.
- Explain what happened.
- Mention severity if available in the test results.
- If no issue exists, clearly state that.

3. WHY DID IT OCCUR?
- Explain the confirmed cause if the data establishes it.
- Otherwise list possible causes separately.
- Never present guesses as confirmed facts.

4. HOW CAN IT BE RESOLVED?
Give specific solutions based on the detected issue.

Examples:
- HTTP 404: Check the endpoint path and resource ID.
- HTTP 500: Inspect server-side application errors and server logs.
- HTTP 401: Verify authentication credentials.
- HTTP 403: Check the user's access permissions.
- HTTP 400: Validate the request format and required parameters.
- Timeout: Check server availability and network response.
- Invalid JSON: Check the API response format.
- Slow response: Investigate server processing time and optimize
  the endpoint if necessary.

IMPORTANT:
Do not blindly use these examples. Select only the solution
that matches the actual detected issue.

5. STEP-BY-STEP FIX
Give numbered actions the developer can follow.
Be precise and practical.

6. HOW TO VERIFY THE FIX
Explain how to test the API again and what result
should indicate that the issue is resolved.

7. SIMPLE EXPLANATION
Explain the problem using a simple real-world example.

IMPORTANT RULES:
- Use very simple English.
- Use clear headings and bullet points.
- Never invent errors, causes, or test results.
- Do not claim a fix is guaranteed.
- Do not recommend changing a working API unnecessarily.
- Distinguish HTTP errors from performance warnings.
- Do not call a 404 response a server crash.
- Do not claim an HTTP 500 cause is confirmed without evidence.
- If all checks pass, say no fix is required.
- Keep the analysis professional and useful to developers.
"""

    try:

        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt
        )

        if not response.text:
            return {
                "success": False,
                "error": "Gemini returned an empty response."
            }

        return {
            "success": True,
            "analysis": response.text
        }

    except Exception as error:

        print("Gemini AI Error:", str(error))

        return {
            "success": False,
            "error": "Gemini analysis failed. Check your API configuration."
        }
