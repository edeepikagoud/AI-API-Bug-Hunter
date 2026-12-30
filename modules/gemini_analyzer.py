
import os
import json
from google import genai
from dotenv import load_dotenv

# Load API key
load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")

# Initialize Gemini client
client = genai.Client(api_key=API_KEY) if API_KEY else None


def analyze_bugs(
    bug_results,
    status_code,
    response_time,
    testing_status=None,
    response_body=None,
    method="GET",
    url=""
):

    if client is None:
        return {
            "success": False,
            "error": "Gemini API key is missing. Check your .env file."
        }

    # Determine test status from bug detection results
    issue_count = bug_results.get("issue_count", 0)

    if testing_status is None:
        testing_status = "Passed" if issue_count == 0 else "Failed"

    prompt = f"""
You are an expert API testing and debugging assistant.

Analyse the following actual API testing information.

API URL: {url}
HTTP METHOD: {method}
TESTING STATUS: {testing_status}
HTTP STATUS CODE: {status_code}
RESPONSE TIME: {response_time} milliseconds

BUG DETECTION RESULTS:
{json.dumps(bug_results, indent=2, default=str)}

ACTUAL API RESPONSE:
{json.dumps(response_body, indent=2, default=str)}

IMPORTANT:
First determine whether the API test PASSED or FAILED.

IF THE TEST PASSED:
- Clearly state that the API test passed.
- Explain what the HTTP status code indicates.
- Describe the available response data and structure.
- Explain the response time.
- Mention that no issues were detected by the configured checks.
- Provide a few useful observations.
- Do not invent bugs or unnecessary fixes.
- State that no fix is currently required.

IF THE TEST FAILED:
- Identify the actual detected issues.
- Explain their possible causes.
- Separate confirmed facts from possible explanations.
- Suggest practical solutions.
- Give steps to verify the corrections.

FOLLOW THIS FORMAT:

1. OVERALL API TESTING RESULT
2. HTTP RESPONSE ANALYSIS
3. DETECTED ISSUES
4. POSSIBLE CAUSES
5. RECOMMENDED ACTIONS
6. HOW TO VERIFY
7. SIMPLE EXPLANATION

RULES:
- Use simple, professional English.
- Base conclusions only on the supplied information.
- Never invent errors, causes or response fields.
- Distinguish HTTP status from the overall testing status.
- A successful HTTP response does not automatically mean
  every configured validation check passed.
- Do not recommend changing a working API unnecessarily.
- If the test passed, clearly explain its successful behaviour.
- If the test failed, focus on the actual detected problems.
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
