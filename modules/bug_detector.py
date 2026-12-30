
def detect_bugs(
    status_code,
    response_body,
    is_json,
    response_time,
    expected_status=200,
    expected_fields=None,
    latency_threshold=1500,
    method="GET"
):
    checks = []
    issues = []

    expected_fields = expected_fields or []
    method = method.upper()

    def add_check(name, passed, message):
        checks.append({
            "name": name,
            "passed": passed,
            "message": message
        })

    # 1. Network connection
    add_check(
        "Network Connection & Reachability",
        True,
        "Successfully connected to the target API server."
    )

    # 2. HTTP status validation
    status_passed = status_code == expected_status

    add_check(
        "HTTP Status Code Validation",
        status_passed,
        f"Received HTTP {status_code}; expected HTTP {expected_status}."
    )

    if not status_passed:
        issues.append({
            "title": "Unexpected HTTP Status Code",
            "severity": "High",
            "category": "Confirmed Failure",
            "description": (
                f"Expected HTTP {expected_status}, "
                f"but received HTTP {status_code}."
            ),
            "suggested_action": (
                "Check the API endpoint, request parameters "
                "and server-side processing."
            )
        })

    # 3. Response latency
    latency_passed = response_time <= latency_threshold

    add_check(
        "Response Latency Threshold",
        latency_passed,
        f"Completed in {response_time} ms "
        f"(limit: {latency_threshold} ms)."
    )

    if not latency_passed:
        issues.append({
            "title": "Slow API Response",
            "severity": "Medium",
            "category": "Performance Warning",
            "description": (
                f"Response time of {response_time} ms "
                f"exceeds the {latency_threshold} ms threshold."
            ),
            "suggested_action": (
                "Investigate server processing, database queries "
                "and network latency."
            )
        })

    # 4. Response body validation
    has_body = (
        response_body is not None
        and response_body != ""
    )

    # Empty bodies are allowed for DELETE and HTTP 204/205
    body_expected = (
        method != "DELETE"
        and status_code not in (204, 205)
    )

    body_passed = has_body or not body_expected

    add_check(
        "Non-Empty Response Body",
        body_passed,
        "Response body received."
        if has_body else
        "Empty response body is allowed for this request."
        if not body_expected else
        "Response body is empty."
    )

    if not body_passed:
        issues.append({
            "title": "Empty Response Body",
            "severity": "Medium",
            "category": "Potential Failure",
            "description": "The API returned an empty response body.",
            "suggested_action": (
                "Check whether the endpoint is expected to return data."
            )
        })

    # 5. JSON format validation
    # Empty bodies are acceptable for DELETE and 204/205 responses.
    json_passed = is_json or not body_expected

    add_check(
        "JSON Format Validation",
        json_passed,
        "Response is valid JSON."
        if is_json else
        "JSON body is not required for this request."
        if not body_expected else
        "Response is not valid JSON."
    )

    if not is_json and has_body and body_expected:
        issues.append({
            "title": "Invalid JSON Response",
            "severity": "High",
            "category": "Confirmed Failure",
            "description": "The response could not be parsed as JSON.",
            "suggested_action": (
                "Check the API response format and content type."
            )
        })

    # 6. Response structure integrity
    structure_ok = True

    if is_json and isinstance(response_body, dict):
        structure_ok = not any(
            response_body.get(key)
            for key in ["error", "errors"]
        )

    add_check(
        "Response Structure Integrity",
        structure_ok,
        "No active error information detected."
        if structure_ok else
        "Potential error information found in response."
    )

    if not structure_ok:
        issues.append({
            "title": "Error Information in Response",
            "severity": "Medium",
            "category": "Potential Failure",
            "description": (
                "The JSON response contains non-empty error information."
            ),
            "suggested_action": (
                "Inspect the error details and verify expected API behavior."
            )
        })

    # 7. Expected response fields
    fields_passed = True
    missing_fields = []

    if expected_fields:
        if not is_json:
            fields_passed = False
            fields_message = (
                "Cannot validate expected fields because "
                "the response is not JSON."
            )

        elif isinstance(response_body, dict):
            missing_fields = [
                field for field in expected_fields
                if field not in response_body
            ]

            fields_passed = not missing_fields

            fields_message = (
                "All expected fields are present."
                if fields_passed else
                f"Missing expected field(s): {', '.join(missing_fields)}."
            )

        else:
            fields_passed = False
            fields_message = (
                "Expected fields could not be checked because "
                "the JSON response is not an object."
            )

    else:
        fields_message = "No expected fields configured."

    add_check(
        "Expected Response Fields",
        fields_passed,
        fields_message
    )

    if missing_fields:
        issues.append({
            "title": "Missing Expected Response Fields",
            "severity": "High",
            "category": "Confirmed Failure",
            "description": (
                "The JSON response is missing required field(s): "
                + ", ".join(missing_fields)
            ),
            "actual": f"Missing keys: {', '.join(missing_fields)}",
            "expected": (
                "Payload containing: "
                + ", ".join(expected_fields)
            ),
            "suggested_action": (
                "Check the API contract, serializer or expected "
                "response fields configuration."
            )
        })

    elif expected_fields and not fields_passed:
        issues.append({
            "title": "Expected Fields Could Not Be Validated",
            "severity": "Medium",
            "category": "Validation Warning",
            "description": fields_message,
            "suggested_action": (
                "Check the response format and provide a JSON object "
                "containing the expected fields."
            )
        })

    # Final statistics
    passed_count = sum(
        1 for check in checks if check["passed"]
    )

    return {
        "checks": checks,
        "issues": issues,
        "total_checks": len(checks),
        "passed_checks": passed_count,
        "failed_checks": len(checks) - passed_count,
        "issue_count": len(issues)
    }
