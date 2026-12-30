
/* =========================================
   API TESTING - FORCE VERTICAL LAYOUT
========================================= */

#page-testing .testing-layout.testing-vertical {
    display: flex !important;
    flex-direction: column !important;
    align-items: stretch !important;
    justify-content: flex-start !important;
    width: 100% !important;
    max-width: 100% !important;
    gap: 28px !important;
}

#page-testing .testing-layout.testing-vertical > .panel {
    display: block !important;
    position: relative;
    width: 100% !important;
    max-width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    flex: 0 0 auto !important;
    box-sizing: border-box !important;
}

#page-testing .testing-panel,
#page-testing .results-panel,
#page-testing .bug-detection-panel {
    grid-column: auto !important;
    float: none !important;
}

#page-testing .result-metrics {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
    width: 100%;
}

#page-testing .response-output {
    width: 100%;
    min-height: 180px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    overflow-x: auto;
    box-sizing: border-box;
}

#page-testing .bug-detection-panel {
    min-height: 180px;
}

@media (max-width: 768px) {
    #page-testing .testing-layout.testing-vertical {
        gap: 18px !important;
    }

    #page-testing .result-metrics {
        grid-template-columns: 1fr;
    }
}

/* =========================================
   AI ANALYSIS - CLEAN PRESENTATION
========================================= */

.ai-result {
    width: 100%;
    margin-top: 24px;
    padding: 24px;
    background: #ffffff;
    border: 1px solid #eeeaf5;
    border-radius: 16px;
    box-sizing: border-box;
}

.ai-result-heading {
    display: flex;
    align-items: center;
    gap: 12px;
    padding-bottom: 18px;
    border-bottom: 1px solid #eeeaf5;
    color: #8060e9;
}

.ai-result-heading h3 {
    margin: 0;
    color: #29253e;
}

.ai-result-content {
    margin-top: 20px;
    color: #403b52;
    font-size: 14px;
    line-height: 1.9;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.ai-result-content strong {
    color: #29253e;
}
let lastTestData = null;
let lastAiText = "";

const HISTORY_KEY = "bugHunterHistory";


/* PAGE NAVIGATION */

function showPage(page) {

    document.querySelectorAll(".page").forEach(element => {
        element.classList.remove("active");
    });

    document.querySelectorAll(".nav-item").forEach(element => {
        element.classList.toggle(
            "active",
            element.dataset.page === page
        );
    });

    const target = document.getElementById(`page-${page}`);

    if (target) {
        target.classList.add("active");
    }

    const titles = {
        dashboard: "Dashboard",
        testing: "API Testing",
        ai: "AI Analysis",
        reports: "Reports",
        history: "Test History",
        settings: "Settings"
    };

    document.getElementById("pageTitle").textContent =
        titles[page] || "Dashboard";

    if (page === "history") {
        renderHistory();
    }

    if (page === "dashboard") {
        updateDashboard();
    }
}


/* REQUEST BODY VISIBILITY */

function updateBodyVisibility() {

    const method = document.getElementById("method").value;

    const showBody = ["POST", "PUT", "PATCH"].includes(method);

    document.getElementById("bodyContainer")
        .classList.toggle("hidden", !showBody);
}


/* SAFE HTML */

function escapeHtml(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => {

        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[character];

    });
}


/* HISTORY */

function getHistory() {

    try {
        return JSON.parse(
            localStorage.getItem(HISTORY_KEY) || "[]"
        );
    } catch {
        return [];
    }
}


function saveHistory(item) {

    const history = getHistory();

    history.unshift(item);

    localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(history.slice(0, 30))
    );
}


/* REQUEST BODY VALIDATION */

function parseRequestBody() {

    const raw = document.getElementById("requestBody").value.trim();

    if (!raw) {
        return null;
    }

    try {
        return JSON.parse(raw);
    } catch {
        throw new Error(
            "Invalid JSON request body. Please correct it."
        );
    }
}


/* RUN API TEST */

async function runApiTest() {

    const url = document.getElementById("apiUrl").value.trim();

    const method = document.getElementById("method").value;

    const button = document.getElementById("testButton");

    const loading = document.getElementById("loadingMessage");

    const stage = document.getElementById("testingStage");

    if (!url) {
        alert("Please enter an API endpoint URL.");
        return;
    }

    let body;

    try {
        body = parseRequestBody();
    } catch (error) {
        alert(error.message);
        return;
    }

    button.disabled = true;

    button.textContent = "Testing...";

    loading.classList.remove("hidden");

    stage.classList.add("hidden");

    document.getElementById("testResult").textContent = "Testing...";

    document.getElementById("responseOutput").textContent =
        "Sending API request...";

    document.getElementById("bugDetectionContent").innerHTML =
        '<div class="empty-state">Checking API response...</div>';

    try {

        const threshold = Number(
            document.getElementById("latencyThresholdInline").value
        ) || 1500;

        const response = await fetch("/test-api", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                url: url,
                method: method,
                body: body,
                latency_threshold: threshold
            })

        });

        const data = await response.json();

        if (!response.ok || data.success === false) {
            throw new Error(data.error || "API testing failed.");
        }

        lastTestData = data;

        lastAiText = "";

        displayTestResults(data);

        displayBugDetection(data.bug_detection);

        saveHistory(data);

        stage.classList.remove("hidden");

        updateDashboard();

    } catch (error) {

        document.getElementById("responseOutput").textContent =
            error.message;

        document.getElementById("testResult").textContent =
            "ERROR";

        document.getElementById("testResult").className =
            "result-badge fail";

        document.getElementById("bugDetectionContent").innerHTML =
            `<div class="bug-item">
                <h4>Unable to complete test</h4>
                <p>${escapeHtml(error.message)}</p>
            </div>`;

    } finally {

        button.disabled = false;

        button.textContent = "▶ Run API Test";

        loading.classList.add("hidden");

    }
}


/* DISPLAY API RESULTS */

function displayTestResults(data) {

    const passed = data.testing_status === "PASSED";

    document.getElementById("statusResult").textContent =
        data.status_code || "—";

    document.getElementById("timeResult").textContent =
        `${Number(data.response_time_ms || 0).toFixed(2)} ms`;

    document.getElementById("resultMetric").textContent =
        data.testing_status || "FAILED";

    const badge = document.getElementById("testResult");

    badge.textContent = passed ? "TEST PASSED" : "TEST FAILED";

    badge.className = passed
        ? "result-badge pass"
        : "result-badge fail";

    document.getElementById("responseOutput").textContent =

        typeof data.response_body === "string"
            ? data.response_body
            : JSON.stringify(data.response_body, null, 2);

}


/* BUG DETECTION */

function displayBugDetection(issues) {

    const container = document.getElementById("bugDetectionContent");

    if (!Array.isArray(issues) || issues.length === 0) {

        container.innerHTML =
            '<div class="empty-state">No issues returned.</div>';

        return;
    }

    container.innerHTML = issues.map(issue => {

        if (typeof issue === "string") {

            return `
                <div class="bug-item">
                    <p>${escapeHtml(issue)}</p>
                </div>
            `;

        }

        return `
            <div class="bug-item">

                <div class="bug-top">

                    <h4>${escapeHtml(issue.type || "Detected Issue")}</h4>

                    <span class="severity">
                        ${escapeHtml(issue.severity || "Info")}
                    </span>

                </div>

                <p>
                    ${escapeHtml(issue.description || "")}
                </p>

                <p>
                    <b>Suggested Action:</b>
                    ${escapeHtml(issue.suggestion || "Review the API.")}
                </p>

            </div>
        `;

    }).join("");

}


/* GEMINI AI ANALYSIS */

async function runAiAnalysis() {

    if (!lastTestData) {

        alert("Please run an API test first.");

        showPage("testing");

        return;
    }

    const button = document.getElementById("aiButton");

    const output = document.getElementById("aiAnalysis");

    button.disabled = true;

    button.textContent = "Generating...";

    output.innerHTML =
        '<div class="empty-state">Gemini is analysing your API test...</div>';

    try {

        const response = await fetch("/analyze-api", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                url: lastTestData.url,

                method: lastTestData.method,

                bug_detection: lastTestData.bug_detection,

                status_code: lastTestData.status_code,

                response_time_ms: lastTestData.response_time_ms

            })

        });

        const data = await response.json();

        if (!response.ok || data.success === false) {
            throw new Error(data.error || "AI analysis failed.");
        }

        /*
         IMPORTANT:
         Backend response is nested inside ai_analysis.
         We must extract the actual text, not display raw JSON.
        */

        const analysisText =
            data.ai_analysis?.analysis ||
            data.analysis ||
            data.result ||
            "No AI analysis was returned.";

        lastAiText = analysisText;

        output.innerHTML = `
            <div class="ai-result">

                <h3>✧ AI Analysis Completed</h3>

                <div class="ai-text">
                    ${escapeHtml(analysisText)}
                </div>

            </div>
        `;

        const history = getHistory();

        if (
            history.length &&
            history[0].url === lastTestData.url
        ) {

            history[0].ai_analysis = analysisText;

            localStorage.setItem(
                HISTORY_KEY,
                JSON.stringify(history)
            );

        }

    } catch (error) {

        output.innerHTML = `
            <div class="bug-item">
                <h4>AI Analysis Unavailable</h4>
                <p>${escapeHtml(error.message)}</p>
            </div>
        `;

    } finally {

        button.disabled = false;

        button.textContent = "✧ Generate AI Analysis";

    }

}


/* HISTORY PAGE */

function renderHistory() {

    const list = document.getElementById("historyList");

    const history = getHistory();

    if (history.length === 0) {

        list.innerHTML =
            '<div class="empty-state">No tests have been run yet.</div>';

        return;
    }

    list.innerHTML = history.map(item => `

        <div class="history-item">

            <div>

                <div class="recent-url">
                    ${escapeHtml(item.method)} ·
                    ${escapeHtml(item.url)}
                </div>

                <div class="recent-meta">
                    HTTP ${escapeHtml(item.status_code)}
                    · ${Number(item.response_time_ms || 0).toFixed(2)} ms
                    · ${escapeHtml(item.timestamp || "")}
                </div>

            </div>

            <span class="mini-status ${
                item.testing_status === "PASSED" ? "pass" : "fail"
            }">
                ${escapeHtml(item.testing_status)}
            </span>

        </div>

    `).join("");

}


function clearHistory() {

    if (!confirm("Clear all test history?")) {
        return;
    }

    localStorage.removeItem(HISTORY_KEY);

    renderHistory();

    updateDashboard();

}


/* DASHBOARD */

function updateDashboard() {

    const history = getHistory();

    const passed = history.filter(
        item => item.testing_status === "PASSED"
    ).length;

    const failed = history.length - passed;

    const issues = history.reduce((total, item) => {

        if (!Array.isArray(item.bug_detection)) {
            return total;
        }

        return total + item.bug_detection.filter(
            issue => issue.type !== "No Issues Detected"
        ).length;

    }, 0);

    document.getElementById("totalTests").textContent =
        history.length;

    document.getElementById("passedTests").textContent =
        passed;

    document.getElementById("failedTests").textContent =
        failed;

    document.getElementById("totalIssues").textContent =
        issues;

    document.getElementById("chartPassed").textContent =
        passed;

    document.getElementById("chartFailed").textContent =
        failed;

    const rate = history.length
        ? Math.round((passed / history.length) * 100)
        : 0;

    document.getElementById("successRate").textContent =
        `${rate}%`;

    document.getElementById("successDonut").style.background =
        `conic-gradient(#8060e9 ${rate}%, #eeeaf5 ${rate}% 100%)`;


    const recent = document.getElementById("dashboardRecent");

    recent.innerHTML = history.length

        ? history.slice(0, 4).map(item => `

            <div class="recent-item">

                <div>

                    <div class="recent-url">
                        ${escapeHtml(item.method)} ·
                        ${escapeHtml(item.url)}
                    </div>

                    <div class="recent-meta">
                        HTTP ${escapeHtml(item.status_code)}
                        · ${Number(item.response_time_ms || 0).toFixed(0)} ms
                    </div>

                </div>

                <span class="mini-status ${
                    item.testing_status === "PASSED" ? "pass" : "fail"
                }">
                    ${escapeHtml(item.testing_status)}
                </span>

            </div>

        `).join("")

        : '<div class="empty-state">Your recent tests will appear here.</div>';


    const times = history.slice(0, 8).map(
        item => Number(item.response_time_ms || 0)
    );

    const average = times.length
        ? Math.round(times.reduce((a, b) => a + b, 0) / times.length)
        : 0;

    document.getElementById("averageResponseTime").textContent =
        `${average} ms average`;

    const chart = document.getElementById("responseChart");

    if (times.length === 0) {

        chart.innerHTML =
            '<div class="empty-state">Run an API test to see response-time data.</div>';

    } else {

        const maximum = Math.max(...times, 1);

        chart.innerHTML = times.slice().reverse().map(
            (time, index) => `

                <div class="bar-col">

                    <div>${Math.round(time)} ms</div>

                    <div class="bar"
                         style="height:${Math.max(7, time / maximum * 65)}px">
                    </div>

                    <span>Test ${index + 1}</span>

                </div>

            `
        ).join("");

    }

}


/* CLEAR FORM */

function clearTestForm() {

    document.getElementById("apiUrl").value = "";

    document.getElementById("requestBody").value = "";

    document.getElementById("responseOutput").textContent =
        "Your API response will appear here after testing.";

    document.getElementById("statusResult").textContent = "—";

    document.getElementById("timeResult").textContent = "—";

    document.getElementById("resultMetric").textContent = "—";

    document.getElementById("testResult").textContent =
        "Waiting for test";

    document.getElementById("testResult").className =
        "result-badge neutral";

    document.getElementById("bugDetectionContent").innerHTML =
        '<div class="empty-state">Detected issues will appear here after testing.</div>';

    document.getElementById("testingStage").classList.add("hidden");

    lastTestData = null;

    lastAiText = "";

}


/* JSON REPORT */

function downloadJson() {

    if (!lastTestData) {

        alert("Run an API test before exporting.");

        return;
    }

    const report = {
        ...lastTestData,
        ai_analysis: lastAiText
    };

    const blob = new Blob(
        [JSON.stringify(report, null, 2)],
        { type: "application/json" }
    );

    const link = document.createElement("a");

    link.href = URL.createObjectURL(blob);

    link.download = "api_bug_hunter_report.json";

    link.click();

    URL.revokeObjectURL(link.href);

    document.getElementById("reportMessage").textContent =
        "JSON report exported successfully.";

}


/* PDF REPORT */

async function downloadPdf() {

    if (!lastTestData) {

        alert("Run an API test before downloading.");

        return;
    }

    const button = document.getElementById("pdfButton");

    button.disabled = true;

    button.textContent = "Preparing PDF...";

    try {

        const response = await fetch("/download-pdf", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                ...lastTestData,
                ai_analysis: lastAiText
            })

        });

        if (!response.ok) {
            throw new Error("PDF generation failed.");
        }

        const blob = await response.blob();

        const link = document.createElement("a");

        link.href = URL.createObjectURL(blob);

        link.download = "api_bug_hunter_report.pdf";

        link.click();

        URL.revokeObjectURL(link.href);

        document.getElementById("reportMessage").textContent =
            "PDF report downloaded successfully.";

    } catch (error) {

        document.getElementById("reportMessage").textContent =
            error.message;

    } finally {

        button.disabled = false;

        button.textContent = "Download PDF Report";

    }

}


/* SETTINGS */

function saveSettings() {

    const value = Math.max(
        100,
        Number(document.getElementById("latencyThreshold").value) || 1500
    );

    localStorage.setItem(
        "bugHunterThreshold",
        String(value)
    );

    document.getElementById("latencyThresholdInline").value =
        value;

    document.getElementById("settingsMessage").textContent =
        "Settings saved successfully.";

}


/* INITIALIZE */

document.addEventListener("DOMContentLoaded", () => {

    const savedThreshold =
        localStorage.getItem("bugHunterThreshold") || "1500";

    document.getElementById("latencyThreshold").value =
        savedThreshold;

    document.getElementById("latencyThresholdInline").value =
        savedThreshold;

    updateBodyVisibility();

    updateDashboard();

});
