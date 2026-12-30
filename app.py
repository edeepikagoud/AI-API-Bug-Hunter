
from flask import Flask, render_template, request, jsonify, send_file
import requests
import time
import json
import io
import html
import re
from datetime import datetime
from urllib.parse import urlparse

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak
)

from modules.bug_detector import detect_bugs
from modules.gemini_analyzer import analyze_bugs


app = Flask(__name__)


# ============================================
# HOME PAGE
# ============================================

@app.route("/")
def home():
    return render_template("index.html")


# ============================================
# API TESTING ROUTE
# ============================================

@app.route("/test-api", methods=["POST"])
def test_api():

    data = request.get_json(silent=True) or {}

    url = data.get("url", "").strip()
    method = data.get("method", "GET").upper()

    headers = data.get("headers", {})
    params = data.get("params", {})
    body = data.get("body")

    expected_status = data.get("expected_status", 200)
    expected_fields = data.get("expected_fields", [])
    latency_threshold = data.get("latency_threshold", 1500)
    timeout_ms = data.get("timeout", 10000)

    # 1. Validate URL
    parsed_url = urlparse(url)

    if parsed_url.scheme not in ("http", "https") or not parsed_url.netloc:
        return jsonify({
            "success": False,
            "error": "Please enter a valid HTTP or HTTPS API URL."
        }), 400

    # 2. Validate HTTP method
    allowed_methods = ["GET", "POST", "PUT", "DELETE"]

    if method not in allowed_methods:
        return jsonify({
            "success": False,
            "error": "Unsupported HTTP method."
        }), 400

    # 3. Validate headers and parameters
    if not isinstance(headers, dict):
        return jsonify({
            "success": False,
            "error": "Headers must be a JSON object."
        }), 400

    if not isinstance(params, dict):
        return jsonify({
            "success": False,
            "error": "Parameters must be a JSON object."
        }), 400

    if body is not None and not isinstance(body, dict):
        return jsonify({
            "success": False,
            "error": "Request body must be a JSON object."
        }), 400

    # 4. Validate numerical settings
    try:
        expected_status = int(expected_status)
        latency_threshold = float(latency_threshold)
        timeout_ms = float(timeout_ms)

        if not 100 <= expected_status <= 599:
            raise ValueError()

        if latency_threshold <= 0 or timeout_ms <= 0:
            raise ValueError()

    except (TypeError, ValueError):
        return jsonify({
            "success": False,
            "error": "Please enter valid positive validation settings."
        }), 400

    # 5. Validate expected fields
    if isinstance(expected_fields, str):
        expected_fields = [
            field.strip()
            for field in expected_fields.split(",")
            if field.strip()
        ]

    if not isinstance(expected_fields, list) or not all(
        isinstance(field, str) for field in expected_fields
    ):
        return jsonify({
            "success": False,
            "error": "Expected fields must be a list or comma-separated string."
        }), 400

    try:

        # 6. Execute actual HTTP request
        start_time = time.perf_counter()

        response = requests.request(
            method=method,
            url=url,
            headers=headers,
            params=params,
            json=body,
            timeout=timeout_ms / 1000
        )

        end_time = time.perf_counter()

        response_time = round(
            (end_time - start_time) * 1000, 2
        )

        # 7. Collect API response
        try:
            response_data = response.json()
            is_json = True

        except ValueError:
            response_data = response.text[:10000]
            is_json = False

        response_size = len(response.content)

        # 8. Automatic rule-based bug detection
        bug_results = detect_bugs(
            status_code=response.status_code,
            response_body=response_data,
            is_json=is_json,
            response_time=response_time,
            expected_status=expected_status,
            expected_fields=expected_fields,
            latency_threshold=latency_threshold,
            method=method
        )

        # 9. Determine testing status
        testing_status = (
            "Passed"
            if bug_results["issue_count"] == 0
            else "Failed"
        )

        # 10. Return testing results
        return jsonify({

            "success": True,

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
            "error": f"API request timed out after {timeout_ms} ms."
        }), 408

    except requests.exceptions.RequestException as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 502


# ============================================
# GEMINI AI ANALYSIS ROUTE
# ============================================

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

    try:

        ai_analysis = analyze_bugs(
            bug_results=bug_results,
            status_code=status_code,
            response_time=response_time
        )

        return jsonify({
            "success": True,
            "ai_analysis": ai_analysis
        })

    except Exception as error:
        app.logger.exception("Gemini AI analysis failed")

        return jsonify({
            "success": False,
            "error": "Gemini AI analysis could not be completed."
        }), 500


# ============================================
# JSON REPORT DOWNLOAD
# ============================================

@app.route("/download-report/json", methods=["POST"])
def download_json_report():

    data = request.get_json(silent=True)

    if not isinstance(data, dict) or not data:
        return jsonify({
            "success": False,
            "error": "No testing results were provided."
        }), 400

    report = {
        "application": "AI API Bug Hunter",
        "report_generated": datetime.now().strftime(
            "%d-%m-%Y %H:%M:%S"
        ),
        "testing_report": data
    }

    json_data = json.dumps(
        report,
        indent=4,
        ensure_ascii=False
    )

    file_buffer = io.BytesIO(json_data.encode("utf-8"))
    file_buffer.seek(0)

    return send_file(
        file_buffer,
        mimetype="application/json",
        as_attachment=True,
        download_name="API_Bug_Hunter_Report.json"
    )


# ============================================
# PDF REPORT HELPER FUNCTIONS
# ============================================

def make_paragraph(value, style):
    """Convert a value into a safely escaped PDF paragraph."""

    safe_text = html.escape(str(value if value is not None else "N/A"))

    return Paragraph(safe_text.replace("\n", "<br/>"), style)


def add_ai_analysis(story, analysis, styles):
    """Format Gemini AI analysis into readable PDF sections."""

    heading_style = styles["AIHeading"]
    body_style = styles["AIBody"]

    if isinstance(analysis, dict):
        analysis = analysis.get("analysis", "")

    if not isinstance(analysis, str) or not analysis.strip():
        story.append(Paragraph(
            "Gemini AI analysis was not generated for this test.",
            body_style
        ))
        return

    lines = analysis.splitlines()
    paragraph_lines = []
    list_items = []
    list_type = None

    def flush_paragraph():
        if paragraph_lines:
            text = "<br/>".join(
                html.escape(line) for line in paragraph_lines
            )
            story.append(Paragraph(text, body_style))
            story.append(Spacer(1, 5))
            paragraph_lines.clear()

    def flush_list():
        nonlocal list_type

        if list_items:
            for item in list_items:
                safe_item = html.escape(item)
                story.append(Paragraph(
                    "• " + safe_item,
                    body_style
                ))
                story.append(Spacer(1, 3))

            list_items.clear()

        list_type = None

    for raw_line in lines:

        line = raw_line.strip()

        if not line:
            flush_paragraph()
            flush_list()
            continue

        # Horizontal separators
        if re.fullmatch(r"-{3,}|\*{3,}|_{3,}", line):
            flush_paragraph()
            flush_list()
            story.append(Spacer(1, 5))
            continue

        # Markdown headings
        heading_match = re.match(r"^(#{1,4})\s+(.*)", line)

        if heading_match:
            flush_paragraph()
            flush_list()

            heading_text = html.escape(heading_match.group(2))

            story.append(Paragraph(
                heading_text,
                heading_style
            ))

            story.append(Spacer(1, 4))
            continue

        # Bullet lists
        bullet_match = re.match(r"^[-*]\s+(.*)", line)

        if bullet_match:
            flush_paragraph()
            list_items.append(bullet_match.group(1))
            list_type = "bullet"
            continue

        # Numbered lists
        number_match = re.match(r"^\d+\.\s+(.*)", line)

        if number_match:
            flush_paragraph()
            list_items.append(number_match.group(1))
            list_type = "number"
            continue

        # Ordinary paragraph
        flush_list()
        paragraph_lines.append(line)

    flush_paragraph()
    flush_list()


# ============================================
# PDF REPORT DOWNLOAD
# ============================================

@app.route("/download-report/pdf", methods=["POST"])
def download_pdf_report():

    data = request.get_json(silent=True)

    if not isinstance(data, dict) or not data:
        return jsonify({
            "success": False,
            "error": "No testing results were provided."
        }), 400

    try:

        pdf_buffer = io.BytesIO()

        document = SimpleDocTemplate(
            pdf_buffer,
            pagesize=A4,
            rightMargin=18 * mm,
            leftMargin=18 * mm,
            topMargin=18 * mm,
            bottomMargin=20 * mm,
            title="AI API Bug Hunter Report",
            author="AI API Bug Hunter"
        )

        styles = getSampleStyleSheet()

        # ------------------------------------
        # PDF STYLES
        # ------------------------------------

        gold = colors.HexColor("#B8955B")
        dark_gold = colors.HexColor("#9B793F")
        light_background = colors.HexColor("#F5F2EB")
        grid_color = colors.HexColor("#D0CBC1")

        styles.add(ParagraphStyle(
            name="ReportTitleCustom",
            parent=styles["Title"],
            fontSize=21,
            leading=26,
            alignment=1,
            textColor=gold,
            spaceAfter=8
        ))

        styles.add(ParagraphStyle(
            name="ReportSubtitle",
            parent=styles["Heading2"],
            fontSize=12,
            leading=16,
            alignment=1,
            textColor=colors.HexColor("#333333"),
            spaceAfter=10
        ))

        styles.add(ParagraphStyle(
            name="SectionHeadingCustom",
            parent=styles["Heading2"],
            fontSize=13,
            leading=17,
            textColor=dark_gold,
            spaceBefore=13,
            spaceAfter=8,
            keepWithNext=True
        ))

        styles.add(ParagraphStyle(
            name="TableHeaderCustom",
            parent=styles["BodyText"],
            fontSize=8,
            leading=11,
            textColor=colors.white,
            fontName="Helvetica-Bold"
        ))

        styles.add(ParagraphStyle(
            name="TableCellCustom",
            parent=styles["BodyText"],
            fontSize=8,
            leading=11,
            textColor=colors.HexColor("#242424"),
            splitLongWords=1
        ))

        styles.add(ParagraphStyle(
            name="ReportBodyCustom",
            parent=styles["BodyText"],
            fontSize=9,
            leading=13,
            spaceAfter=5,
            splitLongWords=1
        ))

        styles.add(ParagraphStyle(
            name="ReportCodeCustom",
            parent=styles["BodyText"],
            fontName="Courier",
            fontSize=7,
            leading=9,
            leftIndent=5,
            rightIndent=5,
            wordWrap="CJK",
            splitLongWords=1
        ))

        styles.add(ParagraphStyle(
            name="AIHeading",
            parent=styles["Heading3"],
            fontSize=10,
            leading=14,
            textColor=dark_gold,
            spaceBefore=8,
            spaceAfter=5,
            keepWithNext=True
        ))

        styles.add(ParagraphStyle(
            name="AIBody",
            parent=styles["BodyText"],
            fontSize=9,
            leading=13,
            spaceAfter=5,
            splitLongWords=1
        ))

        story = []

        # ------------------------------------
        # REPORT TITLE
        # ------------------------------------

        story.append(Paragraph(
            "AI API BUG HUNTER",
            styles["ReportTitleCustom"]
        ))

        story.append(Paragraph(
            "API Testing and Bug Detection Report",
            styles["ReportSubtitle"]
        ))

        story.append(Paragraph(
            "Generated on: " +
            datetime.now().strftime("%d-%m-%Y %H:%M:%S"),
            styles["ReportBodyCustom"]
        ))

        story.append(Spacer(1, 10))

        bug_detection = data.get("bug_detection") or {}

        # ------------------------------------
        # 1. TESTING SUMMARY
        # ------------------------------------

        story.append(Paragraph(
            "1. Testing Summary",
            styles["SectionHeadingCustom"]
        ))

        summary_data = [
            [
                Paragraph("Parameter", styles["TableHeaderCustom"]),
                Paragraph("Result", styles["TableHeaderCustom"])
            ],
            ["Testing Status", str(data.get("testing_status", "N/A"))],
            ["HTTP Status Code", str(data.get("status_code", "N/A"))],
            [
                "Response Time",
                str(data.get("response_time_ms", "N/A")) + " ms"
            ],
            [
                "Response Size",
                str(data.get("response_size_bytes", "N/A")) + " bytes"
            ],
            [
                "Total Checks",
                str(bug_detection.get("total_checks", "N/A"))
            ],
            [
                "Passed Checks",
                str(bug_detection.get("passed_checks", "N/A"))
            ],
            [
                "Failed Checks",
                str(bug_detection.get("failed_checks", "N/A"))
            ],
            [
                "Issues Detected",
                str(bug_detection.get("issue_count", "N/A"))
            ]
        ]

        summary_table = Table(
            [
                row if index == 0 else [
                    make_paragraph(row[0], styles["TableCellCustom"]),
                    make_paragraph(row[1], styles["TableCellCustom"])
                ]
                for index, row in enumerate(summary_data)
            ],
            colWidths=[65 * mm, 95 * mm],
            repeatRows=1
        )

        summary_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), gold),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, grid_color),
            ("BACKGROUND", (0, 1), (-1, -1), light_background),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7)
        ]))

        story.append(summary_table)

        # ------------------------------------
        # 2. BUG DETECTION DETAILS
        # ------------------------------------

        story.append(Paragraph(
            "2. Bug Detection Details",
            styles["SectionHeadingCustom"]
        ))

        issues = bug_detection.get("issues", [])

        if issues:
            for index, issue in enumerate(issues, start=1):

                issue_content = (
                    f"<b>Issue {index}: "
                    f"{html.escape(str(issue.get('title', 'Unknown Issue')))}</b>"
                    f"<br/>Description: "
                    f"{html.escape(str(issue.get('description', 'N/A')))}"
                    f"<br/>Severity: "
                    f"{html.escape(str(issue.get('severity', 'N/A')))}"
                    f"<br/>Suggested Action: "
                    f"{html.escape(str(issue.get('suggested_action', 'N/A')))}"
                )

                story.append(Paragraph(
                    issue_content,
                    styles["ReportBodyCustom"]
                ))

                story.append(Spacer(1, 5))

        else:
            story.append(Paragraph(
                "No bugs or issues were detected.",
                styles["ReportBodyCustom"]
            ))

        # ------------------------------------
        # 3. VALIDATION CHECKS
        # ------------------------------------

        story.append(Paragraph(
            "3. Validation Checks",
            styles["SectionHeadingCustom"]
        ))

        checks = bug_detection.get("checks", [])

        if checks:

            check_rows = [[
                Paragraph("Check", styles["TableHeaderCustom"]),
                Paragraph("Result", styles["TableHeaderCustom"]),
                Paragraph("Message", styles["TableHeaderCustom"])
            ]]

            for check in checks:

                check_rows.append([
                    make_paragraph(
                        check.get("name", "N/A"),
                        styles["TableCellCustom"]
                    ),
                    make_paragraph(
                        "Passed" if check.get("passed") else "Failed",
                        styles["TableCellCustom"]
                    ),
                    make_paragraph(
                        check.get("message", "N/A"),
                        styles["TableCellCustom"]
                    )
                ])

            check_table = Table(
                check_rows,
                colWidths=[43 * mm, 24 * mm, 93 * mm],
                repeatRows=1,
                hAlign="LEFT"
            )

            check_table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), gold),
                ("GRID", (0, 0), (-1, -1), 0.5, grid_color),
                ("BACKGROUND", (0, 1), (-1, -1), light_background),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7)
            ]))

            story.append(check_table)

        else:
            story.append(Paragraph(
                "No validation check details available.",
                styles["ReportBodyCustom"]
            ))

        # ------------------------------------
        # 4. API RESPONSE DATA
        # ------------------------------------

        story.append(Paragraph(
            "4. API Response Data",
            styles["SectionHeadingCustom"]
        ))

        response_json = json.dumps(
            data.get("response_body"),
            indent=2,
            ensure_ascii=False
        )

        story.append(Paragraph(
            "<font name='Courier'>" +
            html.escape(response_json).replace("\n", "<br/>") +
            "</font>",
            styles["ReportCodeCustom"]
        ))

        # ------------------------------------
        # 5. RESPONSE HEADERS
        # ------------------------------------

        story.append(Paragraph(
            "5. Response Headers",
            styles["SectionHeadingCustom"]
        ))

        headers_json = json.dumps(
            data.get("response_headers", {}),
            indent=2,
            ensure_ascii=False
        )

        story.append(Paragraph(
            "<font name='Courier'>" +
            html.escape(headers_json).replace("\n", "<br/>") +
            "</font>",
            styles["ReportCodeCustom"]
        ))

        # ------------------------------------
        # 6. GEMINI AI ANALYSIS
        # ------------------------------------

        story.append(Paragraph(
            "6. Gemini AI Analysis",
            styles["SectionHeadingCustom"]
        ))

        ai_analysis = data.get("ai_analysis")

        add_ai_analysis(
            story,
            ai_analysis,
            styles
        )

        # ------------------------------------
        # 7. CONCLUSION
        # ------------------------------------

        story.append(Paragraph(
            "7. Conclusion",
            styles["SectionHeadingCustom"]
        ))

        testing_status = data.get("testing_status", "Not Available")

        conclusion = (
            "The API testing process completed successfully. "
            "The API response was collected and evaluated using "
            "the configured validation checks. "
            f"Overall testing status: {testing_status}."
        )

        story.append(Paragraph(
            html.escape(conclusion),
            styles["ReportBodyCustom"]
        ))

        story.append(Spacer(1, 15))

        # ------------------------------------
        # BUILD PDF
        # ------------------------------------

        def add_footer(canvas, doc):
            canvas.saveState()

            canvas.setStrokeColor(gold)
            canvas.setLineWidth(0.5)
            canvas.line(
                18 * mm,
                15 * mm,
                A4[0] - 18 * mm,
                15 * mm
            )

            canvas.setFont("Helvetica", 8)
            canvas.setFillColor(colors.HexColor("#777777"))

            canvas.drawString(
                18 * mm,
                10 * mm,
                "AI API Bug Hunter | Intelligent API Testing System"
            )

            canvas.drawRightString(
                A4[0] - 18 * mm,
                10 * mm,
                f"Page {doc.page}"
            )

            canvas.restoreState()

        document.build(
            story,
            onFirstPage=add_footer,
            onLaterPages=add_footer
        )

        pdf_buffer.seek(0)

        return send_file(
            pdf_buffer,
            mimetype="application/pdf",
            as_attachment=True,
            download_name="API_Bug_Hunter_Report.pdf"
        )

    except Exception as error:

        app.logger.exception("PDF report generation failed")

        return jsonify({
            "success": False,
            "error": f"PDF report generation failed: {str(error)}"
        }), 500


# ============================================
# RUN FLASK APPLICATION
# ============================================

if __name__ == "__main__":
    app.run(debug=True)
