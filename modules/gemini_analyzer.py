
import os
import json
import time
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
            "error": "Gemini API key is missing. Check the GEMINI_API_KEY environment variable in Render."
        }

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
- Provide useful observations.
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
- Distinguish HTTP status from overall testing status.
- A successful HTTP response does not automatically mean every configured validation check passed.
- Do not recommend changing a working API unnecessarily.
- If the test passed, explain its successful behaviour.
- If the test failed, focus on actual detected problems.
"""

    # Try the primary model and then a fallback model
    models = [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash"
    ]

    errors = []

    for model in models:

        # Retry temporary server errors
        for attempt in range(2):

            try:
                print(
                    f"Gemini analysis: trying {model}, "
                    f"attempt {attempt + 1}"
                )

                response = client.models.generate_content(
                    model=model,
                    contents=prompt
                )

                analysis_text = response.text

                if not analysis_text:
                    raise ValueError(
                        "Gemini returned an empty response."
                    )

                print(f"Gemini analysis successful using {model}")

                return {
                    "success": True,
                    "analysis": analysis_text,
                    "model": model
                }

            except Exception as error:

                error_message = str(error)

                print(
                    f"Gemini error with {model}: "
                    f"{error_message}"
                )

                errors.append(
                    f"{model}: {error_message}"
                )

                temporary_errors = [
                    "429",
                    "500",
                    "502",
                    "503",
                    "504",
                    "UNAVAILABLE",
                    "RESOURCE_EXHAUSTED",
                    "INTERNAL"
                ]

                is_temporary = any(
                    item in error_message.upper()
                    for item in temporary_errors
                )

                if is_temporary and attempt == 0:
                    time.sleep(2)
                    continue

                break

    return {
        "success": False,
        "error": (
            "Gemini AI could not complete the analysis. "
            "Both available models failed. Please try again later."
        ),
        "details": errors
    }
