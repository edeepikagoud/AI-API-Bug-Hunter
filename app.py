import os
import time
from datetime import datetime
from io import BytesIO

import requests
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request, send_file

from modules.bug_detector import detect_bugs
from modules.gemini_analyzer import analyze_bugs

load_dotenv()

app = Flask(__name__)


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/test-api", methods=["POST"])
def test_api():

    data = request.get_json(silent=True) or {}

    url = str(data.get("url", "")).strip()
    method = str(data.get("method", "GET")).upper()
    body = data.get("body")
    threshold = float(data.get("latency_threshold", 1500))

    if not url:
        return jsonify({
            "success": False,
            "error": "Please enter an API URL."
        }), 400

    if method not in {"GET", "POST", "PUT", "PATCH", "DELETE"}:
        return jsonify({
            "success": False,
            "error": "Unsupported HTTP method."
        }), 400

    try:
        start = time.perf_counter()

        response = requests.request(
            method=method,
            url=url,
            json=body if method in {"POST", "PUT", "PATCH"} else None,
            timeout=15
        )

        elapsed_ms = round(
            (time.perf_counter() - start) * 1000, 2
        )

        try:
            response_body = response.json()
        except ValueError:
            response_body = response.text

        bugs = detect_bugs(
            status_code=response.status_code,
            response_time_ms=elapsed_ms,
            response_body=response_body,
            latency_threshold=threshold
        )

        passed = (
            200 <= response.status_code < 300
            and elapsed_ms <= threshold
        )

        return jsonify({
            "success": True,
            "url": url,
            "method": method,
            "status_code": response.status_code,
            "response_time_ms": elapsed_ms,
            "testing_status": "PASSED" if passed else "FAILED",
            "bug_detection": bugs,
            "response_body": response_body,
            "timestamp": datetime.now().isoformat(
                timespec="seconds"
            )
        })

    except requests.exceptions.Timeout:

        return jsonify({
            "success": True,
            "url": url,
            "method": method,
            "status_code": 0,
            "response_time_ms": 15000,
            "testing_status": "FAILED",
            "bug_detection": [{
                "type": "Request Timeout",
                "severity": "High",
                "description": "The API did not respond within 15 seconds.",
                "suggestion": "Check server availability and response time."
            }],
            "response_body": {
                "error": "Request timed out."
            }
        })

    except requests.exceptions.RequestException as exc:

        return jsonify({
            "success": True,
            "url": url,
            "method": method,
            "status_code": 0,
            "response_time_ms": 0,
            "testing_status": "FAILED",
            "bug_detection": [{
                "type": "Connection Error",
                "severity": "High",
                "description": str(exc),
                "suggestion": "Check the URL and network connection."
            }],
            "response_body": {
                "error": str(exc)
            }
        })


@app.route("/analyze-api", methods=["POST"])
def analyze_api():

    data = request.get_json(silent=True) or {}

    result = analyze_bugs(
        bug_results=data.get("bug_detection", []),
        status_code=data.get("status_code", 0),
        response_time=data.get("response_time_ms", 0),
        method=data.get("method", ""),
        url=data.get("url", "")
    )

    return jsonify({
        "success": True,
        "ai_analysis": result
    })


@app.route("/download-pdf", methods=["POST"])
def download_pdf():

    from reportlab.lib.pagesizes import A4
    from reportlab.pdfgen import canvas

    data = request.get_json(silent=True) or {}

    buffer = BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)

    width, height = A4
    y = height - 50

    def write_line(text, font="Helvetica", size=10):

        nonlocal y

        pdf.setFont(font, size)

        for line in str(text).splitlines() or [""]:

            if y < 50:
                pdf.showPage()
                y = height - 50
                pdf.setFont(font, size)

            pdf.drawString(45, y, line[:110])
            y -= 17

    write_line(
        "AI API BUG HUNTER REPORT",
        "Helvetica-Bold",
        16
    )

    write_line(f"URL: {data.get('url', 'N/A')}")
    write_line(f"Method: {data.get('method', 'N/A')}")
    write_line(f"Status: {data.get('status_code', 'N/A')}")
    write_line(
        f"Response Time: {data.get('response_time_ms', 'N/A')} ms"
    )
    write_line(
        f"Result: {data.get('testing_status', 'N/A')}"
    )

    write_line("")
    write_line("DETECTED ISSUES", "Helvetica-Bold", 12)

    for issue in data.get("bug_detection", []):

        write_line(issue.get("type", "Issue"))
        write_line(issue.get("description", ""))
        write_line(
            f"Suggestion: {issue.get('suggestion', '')}"
        )

    write_line("")
    write_line("AI ANALYSIS", "Helvetica-Bold", 12)

    write_line(data.get("ai_analysis", "Not generated"))

    pdf.save()
    buffer.seek(0)

    return send_file(
        buffer,
        as_attachment=True,
        download_name="api_bug_hunter_report.pdf",
        mimetype="application/pdf"
    )


if __name__ == "__main__":

    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", 5000)),
        debug=True
    )
