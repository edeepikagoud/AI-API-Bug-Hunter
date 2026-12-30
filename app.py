
import io
import json
import time
from datetime import datetime
from urllib.parse import urlparse

import requests
from flask import Flask, jsonify, render_template, request, send_file
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    Preformatted,
    PageBreak
)

from modules.bug_detector import detect_bugs
from modules.gemini_analyzer import analyze_bugs


app = Flask(__name__)
app.config["JSON_SORT_KEYS"] = False

DEFAULT_LATENCY_THRESHOLD = 1500
REQUEST_TIMEOUT = 20


def valid_http_url(url):
    """Check that the supplied URL is an HTTP or HTTPS URL."""
    try:
        parsed = urlparse(url)
        return (
            parsed.scheme in ("http", "https")
            and bool(parsed.netloc)
        )
    except Exception:
        return False


def parse_json_input(value, field_name):
    """Parse optional JSON input."""
    if value in (None, ""):
        return None

    try:
        return json.loads(value)
    except (TypeError, ValueError):
        raise ValueError(f"{field_name} must contain valid JSON.")


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/test-api", methods=["POST"])
def test_api():
    data = request.get_json(silent=True) or {}

    url = str(data.get("url", "")).strip()
    method = str(data.get("method", "GET")).upper().strip()

    if not url or not valid_http_url(url):
        return jsonify({
            "success": False,
            "error": "Please enter a valid HTTP or HTTPS API URL."
        }), 400

    if method not in ("GET", "POST", "PUT", "DELETE"):
        return jsonify({
            "success": False,
            "error": "Unsupported HTTP method."
        }), 400

    try:
        request_body = data.get("body")

        if isinstance(request_body, str) and request_body.strip():
            request_body = json.loads(request_body)

        threshold = int(
            data.get("latency_threshold", DEFAULT_LATENCY_THRESHOLD)
        )

        if threshold < 100 or threshold > 60000:
            raise ValueError()

    except (TypeError, ValueError):
        return jsonify({
            "success": False,
            "error": "Invalid JSON request body or response-time threshold."
        }), 400

    headers = {
        "Accept": "application/json",
        "User-Agent": "AI-API-Bug-Hunter/1.0"
    }

    if method in ("POST", "PUT"):
        headers["Content-Type"] = "application/json"

    try:
        start_time = time.perf_counter()

        response = requests.request(
            method=method,
            url=url,
            json=request_body if method in ("POST", "PUT") else None,
            headers=headers,
            timeout=REQUEST_TIMEOUT
        )

        response_time = round(
            (time.perf_counter() - start_time) * 1000,
            2
        )

        try:
            response_data = response.json()
            is_json = True
        except ValueError:
            response_data = response.text
            is_json = False

        response_size = len(response.content)

        bug_results = detect_bugs(
            status_code=response.status_code,
            response_body=response_data,
            is_json=is_json,
            response_time=response_time,
            expected_status=200,
            expected_fields=[],
            latency_threshold=threshold,
            method=method
        )

        testing_status = (
            "Passed"
            if bug_results.get("issue_count", 0) == 0
            else "Failed"
        )

        return jsonify({
            "success": True,
            "url": url,
            "method": method,
            "testing_status": testing_status,
            "status_code": response.status_code,
            "status_message": response.reason,
            "response_time_ms": response_time,
            "response_size_bytes": response_size,
            "response_headers": dict(response.headers),
            "is_json": is_json,
            "response_body": response_data,
            "bug_detection": bug_results
        })

    except requests.exceptions.Timeout:
        return jsonify({
            "success": False,
            "error": "The API request timed out. Check the endpoint or try again."
        }), 504

    except requests.exceptions.ConnectionError:
        return jsonify({
            "success": False,
            "error": "Could not connect to the API server. Check the URL and server availability."
        }), 502

    except requests.exceptions.RequestException as error:
        app.logger.exception("API request failed")
        return jsonify({
            "success": False,
            "error": "The API request could not be completed."
        }), 502

    except Exception:
        app.logger.exception("Unexpected API testing error")
        return jsonify({
            "success": False,
            "error": "An unexpected error occurred during API testing."
        }), 500


@app.route("/analyze-api", methods=["POST"])
def analyze_api():
    data = request.get_json(silent=True) or {}

    bug_results = data.get("bug_detection")
    status_code = data.get("status_code")
    response_time = data.get("response_time_ms")

    if not isinstance(bug_results, dict):
        return jsonify({
            "success": False,
            "error": "No valid API testing results were provided."
        }), 400

    try:
        status_code = int(status_code)
        response_time = float(response_time)

        if not 100 <= status_code <= 599 or response_time < 0:
            raise ValueError()

    except (TypeError, ValueError):
        return jsonify({
            "success": False,
            "error": "Invalid API response details."
        }), 400

    testing_status = data.get("testing_status")

    if testing_status not in ("Passed", "Failed"):
        testing_status = (
            "Passed"
            if bug_results.get("issue_count", 0) == 0
            else "Failed"
        )

    try:
        ai_analysis = analyze_bugs(
            bug_results=bug_results,
            status_code=status_code,
            response_time=response_time,
            testing_status=testing_status,
            response_body=data.get("response_body"),
            method=data.get("method", "GET"),
            url=data.get("url", "")
        )

        if not isinstance(ai_analysis, dict):
            return jsonify({
                "success": False,
                "error": "The AI analyzer returned an invalid result."
            }), 500

        if not ai_analysis.get("success"):
            return jsonify({
                "success": False,
                "error": ai_analysis.get(
                    "error",
                    "AI analysis could not be completed."
                )
            }), 500

        return jsonify({
            "success": True,
            "ai_analysis": ai_analysis
        })

    except Exception:
        app.logger.exception("Gemini AI analysis failed")
        return jsonify({
            "success": False,
            "error": "Gemini AI analysis could not be completed."
        }), 500


def get_report_data():
    data = request.get_json(silent=True) or {}

    if not isinstance(data, dict):
        return None

    if not isinstance(data.get("bug_detection"), dict):
        return None

    return data


@app.route("/download-report/json", methods=["POST"])
def download_json_report():
    data = get_report_data()

    if data is None:
        return jsonify({
            "success": False,
            "error": "Valid test results are required to create a report."
        }), 400

    data["report_generated_at"] = datetime.now().isoformat(
        timespec="seconds"
    )

    report_json = json.dumps(data, indent=4, default=str)

    return send_file(
        io.BytesIO(report_json.encode("utf-8")),
        mimetype="application/json",
        as_attachment=True,
        download_name="AI_API_Bug_Hunter_Report.json"
    )


@app.route("/download-report/pdf", methods=["POST"])
def download_pdf_report():
    data = get_report_data()

    if data is None:
        return jsonify({
            "success": False,
            "error": "Valid test results are required to create a report."
        }), 400

    buffer = io.BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Title"],
        fontSize=20,
        leading=25,
        textColor=colors.HexColor("#6045C5"),
        alignment=TA_CENTER,
        spaceAfter=8
    )

    heading_style = ParagraphStyle(
        "ReportHeading",
        parent=styles["Heading2"],
        fontSize=13,
        leading=17,
        textColor=colors.HexColor("#6045C5"),
        spaceBefore=12,
        spaceAfter=7
    )

    normal_style = styles["BodyText"]

    story = []

    story.append(Paragraph("AI API BUG HUNTER", title_style))
    story.append(Paragraph("API Testing and Analysis Report", styles["Heading2"]))
    story.append(Spacer(1, 8))

    generated = datetime.now().strftime("%d %B %Y, %I:%M %p")

    story.append(Paragraph(
        f"<b>Report generated:</b> {generated}",
        normal_style
    ))

    story.append(Spacer(1, 12))

    status = str(data.get("testing_status", "Not available"))
    status_code = str(data.get("status_code", "N/A"))
    method = str(data.get("method", "N/A"))
    url = str(data.get("url", "N/A"))
    response_time = str(data.get("response_time_ms", "N/A"))
    response_size = str(data.get("response_size_bytes", "N/A"))

    summary = [
        ["Test Detail", "Result"],
        ["API URL", url],
        ["HTTP Method", method],
        ["Testing Status", status],
        ["HTTP Status Code", status_code],
        ["Response Time", f"{response_time} ms"],
        ["Response Size", f"{response_size} bytes"]
    ]

    summary_table = Table(summary, colWidths=[45 * mm, 125 * mm])

    summary_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#6045C5")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#DDDAE8")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("PADDING", (0, 0), (-1, -1), 7),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [
            colors.white,
            colors.HexColor("#F7F5FC")
        ])
    ]))

    story.append(summary_table)

    bug_results = data.get("bug_detection", {})

    story.append(Paragraph("Bug Detection Summary", heading_style))

    counts = [
        ["Total Checks", str(bug_results.get("total_checks", 0))],
        ["Passed Checks", str(bug_results.get("passed_checks", 0))],
        ["Failed Checks", str(bug_results.get("failed_checks", 0))],
        ["Issues Detected", str(bug_results.get("issue_count", 0))]
    ]

    counts_table = Table(
        [["Metric", "Count"]] + counts,
        colWidths=[85 * mm, 85 * mm]
    )

    counts_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#6045C5")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#DDDAE8")),
        ("PADDING", (0, 0), (-1, -1), 7)
    ]))

    story.append(counts_table)

    story.append(Paragraph("Validation Checks", heading_style))

    checks = bug_results.get("checks", [])

    if checks:
        check_rows = [["Check", "Result", "Details"]]

        for check in checks:
            check_rows.append([
                str(check.get("name", "Check")),
                "Passed" if check.get("passed") else "Failed",
                str(check.get("message", ""))
            ])

        check_table = Table(
            check_rows,
            colWidths=[42 * mm, 25 * mm, 103 * mm],
            repeatRows=1
        )

        check_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#6045C5")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#DDDAE8")),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("PADDING", (0, 0), (-1, -1), 6)
        ]))

        story.append(check_table)
    else:
        story.append(Paragraph("No validation checks were returned.", normal_style))

    story.append(Paragraph("Detected Issues", heading_style))

    issues = bug_results.get("issues", [])

    if issues:
        for index, issue in enumerate(issues, start=1):
            if isinstance(issue, dict):
                issue_text = json.dumps(issue, indent=2, default=str)
            else:
                issue_text = str(issue)

            story.append(Paragraph(
                f"<b>Issue {index}</b>",
                normal_style
            ))
            story.append(Preformatted(issue_text, styles["Code"]))
            story.append(Spacer(1, 5))
    else:
        story.append(Paragraph(
            "No issues were detected by the configured validation checks.",
            normal_style
        ))

    story.append(Paragraph("API Response Body", heading_style))

    response_body = json.dumps(
        data.get("response_body"),
        indent=2,
        default=str
    )

    story.append(Preformatted(response_body[:12000], styles["Code"]))

    ai_data = data.get("ai_analysis")

    if isinstance(ai_data, dict):
        story.append(Paragraph("Gemini AI Analysis", heading_style))

        analysis_text = ai_data.get("analysis")

        if analysis_text:
            for line in str(analysis_text).splitlines():
                safe_line = (
                    line.replace("&", "&amp;")
                        .replace("<", "&lt;")
                        .replace(">", "&gt;")
                )
                if safe_line.strip():
                    story.append(Paragraph(safe_line, normal_style))
                else:
                    story.append(Spacer(1, 4))
        else:
            story.append(Paragraph(
                ai_data.get("error", "No AI analysis was included."),
                normal_style
            ))

    story.append(Spacer(1, 15))
    story.append(Paragraph(
        "<b>Conclusion:</b> The testing result is based on the configured "
        "validation checks and the API response received during this test.",
        normal_style
    ))

    document.build(story)
    buffer.seek(0)

    return send_file(
        buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name="AI_API_Bug_Hunter_Report.pdf"
    )


@app.errorhandler(404)
def page_not_found(error):
    if request.path.startswith("/"):
        return jsonify({
            "success": False,
            "error": "The requested page or API route was not found."
        }), 404

    return "Page not found", 404


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
