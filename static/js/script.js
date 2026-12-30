
document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 1. ELEMENT REFERENCES
    // ==========================================

    const introScreen = document.getElementById("introScreen");
    const mainApp = document.getElementById("mainApp");

    const launchButton = document.getElementById("launchButton");
    const skipButton = document.getElementById("skipButton");

    const sidebar = document.getElementById("sidebar");
    const menuToggle = document.getElementById("menuToggle");
    const closeSidebar = document.getElementById("closeSidebar");

    const pageTitle = document.getElementById("pageTitle");
    const currentDate = document.getElementById("currentDate");

    const apiUrl = document.getElementById("apiUrl");
    const method = document.getElementById("method");
    const requestBody = document.getElementById("requestBody");
    const bodyContainer = document.getElementById("bodyContainer");

    const testButton = document.getElementById("testButton");
    const clearButton = document.getElementById("clearButton");

    const loadingMessage = document.getElementById("loadingMessage");
    const testingStage = document.getElementById("testingStage");

    const statusResult = document.getElementById("statusResult");
    const timeResult = document.getElementById("timeResult");
    const testResult = document.getElementById("testResult");
    const responseOutput = document.getElementById("responseOutput");

    const aiButton = document.getElementById("aiButton");
    const aiAnalysis = document.getElementById("aiAnalysis");

    const pdfButton = document.getElementById("pdfButton");
    const jsonButton = document.getElementById("jsonButton");
    const reportMessage = document.getElementById("reportMessage");

    const historyList = document.getElementById("historyList");
    const clearHistoryButton = document.getElementById("clearHistoryButton");

    const latencyThreshold = document.getElementById("latencyThreshold");
    const saveSettingsButton = document.getElementById("saveSettingsButton");
    const settingsMessage = document.getElementById("settingsMessage");


    // ==========================================
    // 2. APPLICATION STATE
    // ==========================================

    let lastTestData = null;
    let lastAiAnalysis = null;
    let isTesting = false;
    let isAnalyzing = false;

    const HISTORY_KEY = "apiBugHunterHistory";
    const SETTINGS_KEY = "apiBugHunterThreshold";

    let history = [];

    try {
        const savedHistory = JSON.parse(localStorage.getItem(HISTORY_KEY));
        history = Array.isArray(savedHistory) ? savedHistory : [];
    } catch (error) {
        history = [];
    }


    // ==========================================
    // 3. CINEMATIC INTRO
    // ==========================================

    function launchPlatform() {
        if (introScreen) {
            introScreen.classList.add("hide");
        }

        if (mainApp) {
            mainApp.classList.add("show");
        }
    }

    if (launchButton) {
        launchButton.addEventListener("click", launchPlatform);
    }

    if (skipButton) {
        skipButton.addEventListener("click", launchPlatform);
    }


    // ==========================================
    // 4. DATE
    // ==========================================

    if (currentDate) {
        currentDate.textContent = new Date().toLocaleDateString(
            "en-IN",
            {
                day: "2-digit",
                month: "short",
                year: "numeric"
            }
        );
    }


    // ==========================================
    // 5. NAVIGATION
    // ==========================================

    const navItems = document.querySelectorAll(".nav-item");
    const pages = document.querySelectorAll(".page");

    const pageNames = {
        dashboard: "Dashboard",
        testing: "API Testing",
        ai: "AI Analysis",
        reports: "Reports",
        history: "Test History",
        settings: "Settings"
    };

    function showPage(pageName) {

        const targetPage = document.getElementById("page-" + pageName);

        if (!targetPage) {
            return;
        }

        pages.forEach(page => {
            page.classList.remove("active");
        });

        targetPage.classList.add("active");

        navItems.forEach(item => {
            item.classList.toggle(
                "active",
                item.dataset.page === pageName
            );
        });

        if (pageTitle) {
            pageTitle.textContent = pageNames[pageName] || "Dashboard";
        }

        if (sidebar) {
            sidebar.classList.remove("open");
        }

        if (pageName === "dashboard") {
            updateDashboard();
        }

        if (pageName === "history") {
            renderHistory();
        }

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    navItems.forEach(item => {
        item.addEventListener("click", function () {
            showPage(this.dataset.page);
        });
    });

    document.querySelectorAll("[data-go]").forEach(button => {
        button.addEventListener("click", function () {
            showPage(this.dataset.go);
        });
    });

    if (menuToggle && sidebar) {
        menuToggle.addEventListener("click", function () {
            sidebar.classList.toggle("open");
        });
    }

    if (closeSidebar && sidebar) {
        closeSidebar.addEventListener("click", function () {
            sidebar.classList.remove("open");
        });
    }


    // ==========================================
    // 6. HTTP METHOD BODY VISIBILITY
    // ==========================================

    function updateBodyVisibility() {

        if (!method || !bodyContainer) {
            return;
        }

        const selectedMethod = method.value.toUpperCase();

        if (
            selectedMethod === "POST" ||
            selectedMethod === "PUT"
        ) {
            bodyContainer.style.display = "block";
        } else {
            bodyContainer.style.display = "none";
        }
    }

    if (method) {
        method.addEventListener("change", updateBodyVisibility);
        updateBodyVisibility();
    }


    // ==========================================
    // 7. RESPONSE HELPERS
    // ==========================================

    async function readJson(response) {

        const text = await response.text();

        try {
            return JSON.parse(text);
        } catch (error) {
            return {
                success: false,
                error: text || "The server returned an empty response."
            };
        }
    }

    function safeText(value) {
        return String(value ?? "");
    }

    function formatResponse(value) {

        if (typeof value === "string") {
            try {
                return JSON.stringify(JSON.parse(value), null, 2);
            } catch (error) {
                return value;
            }
        }

        return JSON.stringify(value, null, 2);
    }

    function showMessage(element, message, isError = false) {

        if (!element) {
            return;
        }

        element.textContent = message;
        element.style.color = isError ? "#df6478" : "#8060e9";
    }


    // ==========================================
    // 8. AI ANALYSIS DISPLAY
    // ==========================================

    function escapeHTML(value) {

        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function displayAnalysis(text) {

        if (!aiAnalysis) {
            return;
        }

        const lines = String(text || "").split("\n");

        let html = "";
        let inList = false;

        lines.forEach(line => {

            const trimmed = line.trim();

            if (!trimmed) {
                if (inList) {
                    html += "</ul>";
                    inList = false;
                }
                return;
            }

            if (/^#{1,3}\s+/.test(trimmed)) {

                if (inList) {
                    html += "</ul>";
                    inList = false;
                }

                const heading = escapeHTML(
                    trimmed.replace(/^#{1,3}\s+/, "")
                );

                html += `<h3>${heading}</h3>`;
                return;
            }

            if (/^[-*]\s+/.test(trimmed)) {

                if (!inList) {
                    html += "<ul>";
                    inList = true;
                }

                html += `<li>${escapeHTML(
                    trimmed.replace(/^[-*]\s+/, "")
                )}</li>`;

                return;
            }

            if (inList) {
                html += "</ul>";
                inList = false;
            }

            html += `<p>${escapeHTML(trimmed)}</p>`;
        });

        if (inList) {
            html += "</ul>";
        }

        aiAnalysis.innerHTML = html ||
            "<p>No analysis content was returned.</p>";
    }


    // ==========================================
    // 9. HISTORY STORAGE
    // ==========================================

    function saveHistory(data) {

        const record = {
            id: Date.now(),
            date: new Date().toLocaleString("en-IN"),

            url: data.url || "",
            method: data.method || "GET",

            testing_status: data.testing_status || "Failed",
            status_code: data.status_code ?? "N/A",

            response_time_ms: Number(data.response_time_ms) || 0,
            response_size_bytes: data.response_size_bytes || 0,

            bug_detection: data.bug_detection || {},
            response_body: data.response_body ?? null,
            response_headers: data.response_headers || {},
            is_json: data.is_json ?? false
        };

        history.unshift(record);

        history = history.slice(0, 50);

        try {
            localStorage.setItem(
                HISTORY_KEY,
                JSON.stringify(history)
            );
        } catch (error) {
            console.error("Could not save test history:", error);
        }

        return record;
    }


    // ==========================================
    // 10. TEST STATUS HELPERS
    // ==========================================

    function isPassed(record) {

        const status = String(
            record.testing_status || ""
        ).toLowerCase();

        return (
            status === "passed" ||
            status === "pass" ||
            status === "success"
        );
    }

    function countIssues(record) {

        const bugs = record.bug_detection;

        if (!bugs) {
            return 0;
        }

        if (typeof bugs === "number") {
            return bugs;
        }

        if (Array.isArray(bugs)) {
            return bugs.length;
        }

        if (typeof bugs === "object") {

            if (Array.isArray(bugs.issues)) {
                return bugs.issues.length;
            }

            if (Array.isArray(bugs.detected_issues)) {
                return bugs.detected_issues.length;
            }

            if (typeof bugs.issue_count === "number") {
                return bugs.issue_count;
            }

            if (typeof bugs.total_issues === "number") {
                return bugs.total_issues;
            }

            if (typeof bugs.has_bug === "boolean") {
                return bugs.has_bug ? 1 : 0;
            }

            if (typeof bugs.bug_detected === "boolean") {
                return bugs.bug_detected ? 1 : 0;
            }
        }

        return 0;
    }


    // ==========================================
    // 11. ANIMATED COUNTERS
    // ==========================================

    function animateCounter(element, target) {

        if (!element) {
            return;
        }

        const finalValue = Number(target) || 0;
        const duration = 650;
        const startTime = performance.now();

        function update(now) {

            const progress = Math.min(
                (now - startTime) / duration,
                1
            );

            const eased = 1 - Math.pow(1 - progress, 3);

            element.textContent = Math.round(
                finalValue * eased
            ).toLocaleString("en-IN");

            if (progress < 1) {
                requestAnimationFrame(update);
            }
        }

        requestAnimationFrame(update);
    }


    // ==========================================
    // 12. DASHBOARD ANALYTICS
    // ==========================================

    function updateAnalytics() {

        const total = history.length;

        const passed = history.filter(isPassed).length;
        const failed = total - passed;

        const successRate = total
            ? Math.round((passed / total) * 100)
            : 0;

        const totalTime = history.reduce(
            (sum, record) =>
                sum + (Number(record.response_time_ms) || 0),
            0
        );

        const averageTime = total
            ? Math.round(totalTime / total)
            : 0;

        const successDonut = document.getElementById("successDonut");
        const successRateElement = document.getElementById("successRate");

        const chartPassed = document.getElementById("chartPassed");
        const chartFailed = document.getElementById("chartFailed");

        const averageResponseTime =
            document.getElementById("averageResponseTime");

        if (successDonut) {

            successDonut.style.background =
                `conic-gradient(
                    #20b985 0% ${successRate}%,
                    #ef6478 ${successRate}% 100%
                )`;

            if (total === 0) {
                successDonut.style.background =
                    "conic-gradient(#eeeaf5 0% 100%)";
            }
        }

        if (successRateElement) {
            successRateElement.textContent = successRate + "%";
        }

        if (chartPassed) {
            chartPassed.textContent = passed;
        }

        if (chartFailed) {
            chartFailed.textContent = failed;
        }

        if (averageResponseTime) {
            averageResponseTime.textContent = averageTime + " ms";
        }

        // RESPONSE TIME CHART

        const responseChart = document.getElementById("responseChart");

        if (!responseChart) {
            return;
        }

        const recent = history.slice(0, 7).reverse();

        if (!recent.length) {

            responseChart.innerHTML = `
                <div class="empty-chart">
                    Run API tests to see response-time analytics.
                </div>
            `;

            return;
        }

        const maximum = Math.max(
            ...recent.map(record =>
                Number(record.response_time_ms) || 0
            ),
            1
        );

        responseChart.innerHTML = recent.map((record, index) => {

            const time = Number(record.response_time_ms) || 0;

            const height = Math.max(
                5,
                (time / maximum) * 100
            );

            return `
                <div class="chart-bar-group"
                     title="${time} ms">
                    <div
                        class="chart-bar"
                        style="height:${height}px"
                    ></div>
                    <span>${index + 1}</span>
                </div>
            `;

        }).join("");
    }


    // ==========================================
    // 13. UPDATE DASHBOARD
    // ==========================================

    function updateDashboard() {

        const total = history.length;

        const passed = history.filter(isPassed).length;
        const failed = total - passed;

        const issues = history.reduce(
            (sum, record) => sum + countIssues(record),
            0
        );

        animateCounter(
            document.getElementById("totalTests"),
            total
        );

        animateCounter(
            document.getElementById("passedTests"),
            passed
        );

        animateCounter(
            document.getElementById("failedTests"),
            failed
        );

        animateCounter(
            document.getElementById("totalIssues"),
            issues
        );

        updateAnalytics();

        const dashboardRecent =
            document.getElementById("dashboardRecent");

        if (!dashboardRecent) {
            return;
        }

        if (!history.length) {

            dashboardRecent.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-inbox"></i>
                    <h4>No activity yet</h4>
                    <p>Your recent API tests will appear here.</p>
                </div>
            `;

            return;
        }

        dashboardRecent.innerHTML = history
            .slice(0, 5)
            .map(record => {

                const passedTest = isPassed(record);

                const statusClass = passedTest
                    ? "status-passed"
                    : "status-failed";

                const statusText = passedTest
                    ? "PASSED"
                    : "FAILED";

                return `
                    <div class="recent-item">

                        <div class="recent-icon ${
                            passedTest ? "green-icon" : "red-icon"
                        }">
                            <i class="fa-solid ${
                                passedTest
                                    ? "fa-check"
                                    : "fa-triangle-exclamation"
                            }"></i>
                        </div>

                        <div class="recent-details">
                            <strong>${escapeHTML(record.method)} API Request</strong>
                            <span>${escapeHTML(record.url)}</span>
                        </div>

                        <span class="recent-status ${statusClass}">
                            ${statusText}
                        </span>

                    </div>
                `;

            }).join("");
    }


    // ==========================================
    // 14. HISTORY DISPLAY
    // ==========================================

    function renderHistory() {

        if (!historyList) {
            return;
        }

        if (!history.length) {

            historyList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-clock-rotate-left"></i>
                    <h4>No test history</h4>
                    <p>Your completed API tests will be stored here.</p>
                </div>
            `;

            return;
        }

        historyList.innerHTML = history.map(record => {

            const passedTest = isPassed(record);

            return `
                <div class="history-item">

                    <div class="history-info">
                        <strong>${escapeHTML(record.method)} — ${escapeHTML(record.url)}</strong>
                        <span>${escapeHTML(record.date)}</span>
                    </div>

                    <div class="history-meta">

                        <span>Status: ${escapeHTML(record.status_code)}</span>

                        <span>${Number(record.response_time_ms) || 0} ms</span>

                        <span class="recent-status ${
                            passedTest ? "status-passed" : "status-failed"
                        }">
                            ${passedTest ? "PASSED" : "FAILED"}
                        </span>

                        <button
                            class="history-view-button"
                            data-history-id="${record.id}"
                            type="button">
                            View Result
                        </button>

                    </div>

                </div>
            `;

        }).join("");

        historyList.querySelectorAll("[data-history-id]")
            .forEach(button => {

                button.addEventListener("click", function () {

                    const record = history.find(
                        item => String(item.id) === this.dataset.historyId
                    );

                    if (!record) {
                        return;
                    }

                    lastTestData = record;

                    if (apiUrl) {
                        apiUrl.value = record.url;
                    }

                    if (method) {
                        method.value = record.method;
                        updateBodyVisibility();
                    }

                    if (statusResult) {
                        statusResult.textContent = record.status_code;
                    }

                    if (timeResult) {
                        timeResult.textContent =
                            record.response_time_ms + " ms";
                    }

                    if (testResult) {
                        testResult.textContent =
                            record.testing_status;
                    }

                    if (responseOutput) {
                        responseOutput.textContent =
                            formatResponse(record.response_body);
                    }

                    if (aiButton) {
                        aiButton.disabled = false;
                    }

                    updateReportButtons();

                    showPage("testing");
                });
            });
    }


    // ==========================================
    // 15. CLEAR HISTORY
    // ==========================================

    if (clearHistoryButton) {

        clearHistoryButton.addEventListener("click", function () {

            if (!history.length) {
                return;
            }

            const confirmed = confirm(
                "Are you sure you want to clear all test history?"
            );

            if (!confirmed) {
                return;
            }

            history = [];

            localStorage.removeItem(HISTORY_KEY);

            renderHistory();
            updateDashboard();

        });
    }


    // ==========================================
    // 16. REPORT BUTTON STATES
    // ==========================================

    function updateReportButtons() {

        const hasData = Boolean(lastTestData);

        if (pdfButton) {
            pdfButton.disabled = !hasData;
        }

        if (jsonButton) {
            jsonButton.disabled = !hasData;
        }
    }


    // ==========================================
    // 17. DOWNLOAD REPORTS
    // ==========================================

    async function downloadReport(format) {

        if (!lastTestData) {
            showMessage(
                reportMessage,
                "Please execute an API test first.",
                true
            );
            return;
        }

        const isPDF = format === "pdf";

        const endpoint = isPDF
            ? "/download-report/pdf"
            : "/download-report/json";

        const button = isPDF ? pdfButton : jsonButton;

        const originalText = button.innerHTML;

        button.disabled = true;
        button.innerHTML =
            '<i class="fa-solid fa-spinner fa-spin"></i> Preparing...';

        showMessage(reportMessage, "Preparing your report...");

        try {

            const response = await fetch(endpoint, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(lastTestData)

            });

            if (!response.ok) {

                const errorData = await readJson(response);

                throw new Error(
                    errorData.error ||
                    errorData.message ||
                    "Report generation failed."
                );
            }

            const blob = await response.blob();

            const downloadUrl = URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = downloadUrl;

            link.download = isPDF
                ? "AI_API_Bug_Hunter_Report.pdf"
                : "AI_API_Bug_Hunter_Report.json";

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(downloadUrl);

            showMessage(
                reportMessage,
                "Your report has been downloaded successfully."
            );

        } catch (error) {

            console.error("Report error:", error);

            showMessage(
                reportMessage,
                error.message || "Unable to generate report.",
                true
            );

        } finally {

            button.disabled = !lastTestData;
            button.innerHTML = originalText;

        }
    }

    if (pdfButton) {
        pdfButton.addEventListener("click", () => {
            downloadReport("pdf");
        });
    }

    if (jsonButton) {
        jsonButton.addEventListener("click", () => {
            downloadReport("json");
        });
    }


    // ==========================================
    // 18. API TESTING
    // ==========================================

    if (testButton) {

        testButton.addEventListener("click", async function () {

            if (isTesting) {
                return;
            }

            const url = apiUrl.value.trim();
            const selectedMethod = method.value.toUpperCase();

            if (!url) {

                alert("Please enter an API endpoint URL.");
                apiUrl.focus();

                return;
            }

            let parsedBody = {};

            if (
                selectedMethod === "POST" ||
                selectedMethod === "PUT"
            ) {

                const bodyText = requestBody.value.trim();

                if (bodyText) {

                    try {
                        parsedBody = JSON.parse(bodyText);
                    } catch (error) {

                        alert("Invalid JSON request body. Please correct it.");
                        requestBody.focus();

                        return;
                    }
                }
            }

            isTesting = true;

            const originalButton = testButton.innerHTML;

            testButton.disabled = true;
            testButton.innerHTML =
                '<i class="fa-solid fa-spinner fa-spin"></i> Testing...';

            if (loadingMessage) {
                loadingMessage.style.display = "flex";
            }

            if (testingStage) {
                testingStage.textContent =
                    "Connecting to the API endpoint...";
            }

            if (responseOutput) {
                responseOutput.textContent =
                    "Executing API request...";
            }

            if (aiButton) {
                aiButton.disabled = true;
            }

            lastTestData = null;
            lastAiAnalysis = null;

            updateReportButtons();

            if (aiAnalysis) {
                aiAnalysis.innerHTML = `
                    <div class="ai-empty-state">
                        <div class="ai-empty-icon">
                            <i class="fa-solid fa-lightbulb"></i>
                        </div>
                        <h3>Ready for intelligent analysis</h3>
                        <p>Execute your API test and generate an AI explanation here.</p>
                    </div>
                `;
            }

            try {

                const payload = {

                    url: url,

                    method: selectedMethod,

                    headers: {},

                    params: {},

                    body: parsedBody,

                    expected_status: 200,

                    expected_fields: [],

                    latency_threshold:
                        Number(latencyThreshold?.value) || 1500,

                    timeout: 10000

                };

                const response = await fetch("/test-api", {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(payload)

                });

                const data = await readJson(response);

                if (!response.ok) {

                    throw new Error(
                        data.error ||
                        data.message ||
                        "The API testing request failed."
                    );
                }

                lastTestData = data;

                // SAVE TEST HISTORY

                const savedRecord = saveHistory(data);

                lastTestData = {
                    ...data,
                    id: savedRecord.id
                };

                // UPDATE RESULT METRICS

                if (statusResult) {
                    statusResult.textContent =
                        data.status_code ?? "N/A";
                }

                if (timeResult) {
                    timeResult.textContent =
                        (Number(data.response_time_ms) || 0) + " ms";
                }

                if (testResult) {
                    testResult.textContent =
                        data.testing_status || "Completed";
                }

                // SHOW RESPONSE

                if (responseOutput) {

                    responseOutput.textContent =
                        formatResponse(
                            data.response_body ??
                            data.response ??
                            data
                        );
                }

                if (aiButton) {
                    aiButton.disabled = false;
                }

                updateReportButtons();

                updateDashboard();

                renderHistory();

                if (testingStage) {
                    testingStage.textContent =
                        "API test completed successfully.";
                }

            } catch (error) {

                console.error("API test error:", error);

                if (testResult) {
                    testResult.textContent = "Error";
                }

                if (responseOutput) {
                    responseOutput.textContent =
                        "API testing error:\n\n" + error.message;
                }

                alert(
                    "API testing failed: " + error.message
                );

            } finally {

                isTesting = false;

                testButton.disabled = false;
                testButton.innerHTML = originalButton;

                if (loadingMessage) {
                    loadingMessage.style.display = "none";
                }

            }

        });
    }


    // ==========================================
    // 19. CLEAR API TEST FORM
    // ==========================================

    if (clearButton) {

        clearButton.addEventListener("click", function () {

            if (apiUrl) {
                apiUrl.value = "";
            }

            if (method) {
                method.value = "GET";
                updateBodyVisibility();
            }

            if (requestBody) {
                requestBody.value = "";
            }

            if (statusResult) {
                statusResult.textContent = "--";
            }

            if (timeResult) {
                timeResult.textContent = "--";
            }

            if (testResult) {
                testResult.textContent = "Waiting";
            }

            if (responseOutput) {
                responseOutput.textContent =
                    "Your API response will appear here after executing a test.";
            }

            lastTestData = null;
            lastAiAnalysis = null;

            if (aiButton) {
                aiButton.disabled = true;
            }

            if (aiAnalysis) {
                aiAnalysis.innerHTML = `
                    <div class="ai-empty-state">
                        <div class="ai-empty-icon">
                            <i class="fa-solid fa-lightbulb"></i>
                        </div>
                        <h3>Ready for intelligent analysis</h3>
                        <p>Execute an API test first to begin AI analysis.</p>
                    </div>
                `;
            }

            updateReportButtons();

        });
    }


    // ==========================================
    // 20. GEMINI AI ANALYSIS
    // ==========================================

    if (aiButton) {

        aiButton.addEventListener("click", async function () {

            if (!lastTestData || isAnalyzing) {
                return;
            }

            isAnalyzing = true;

            const originalButton = aiButton.innerHTML;

            aiButton.disabled = true;

            aiButton.innerHTML =
                '<i class="fa-solid fa-spinner fa-spin"></i> Analyzing...';

            if (aiAnalysis) {
                aiAnalysis.innerHTML = `
                    <div class="ai-empty-state">
                        <div class="ai-empty-icon">
                            <i class="fa-solid fa-brain fa-pulse"></i>
                        </div>
                        <h3>AI is analyzing your API results</h3>
                        <p>Identifying potential causes and preparing recommendations...</p>
                    </div>
                `;
            }

            try {

                const payload = {

                    bug_detection:
                        lastTestData.bug_detection || {},

                    status_code:
                        lastTestData.status_code ?? "N/A",

                    response_time_ms:
                        lastTestData.response_time_ms ?? 0

                };

                const response = await fetch("/analyze-api", {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(payload)

                });

                const data = await readJson(response);

                if (!response.ok) {

                    throw new Error(
                        data.error ||
                        data.message ||
                        "AI analysis request failed."
                    );
                }

                if (
                    !data.ai_analysis ||
                    data.ai_analysis.success !== true
                ) {

                    throw new Error(
                        data.ai_analysis?.error ||
                        data.error ||
                        "AI analysis could not be generated."
                    );
                }

                lastAiAnalysis = data.ai_analysis.analysis;

                displayAnalysis(lastAiAnalysis);

            } catch (error) {

                console.error("AI analysis error:", error);

                if (aiAnalysis) {

                    aiAnalysis.innerHTML = `
                        <div class="ai-empty-state">
                            <div class="ai-empty-icon">
                                <i class="fa-solid fa-circle-exclamation"></i>
                            </div>
                            <h3>AI analysis unavailable</h3>
                            <p>${escapeHTML(error.message)}</p>
                        </div>
                    `;
                }

            } finally {

                isAnalyzing = false;

                aiButton.disabled = !lastTestData;
                aiButton.innerHTML = originalButton;

            }

        });
    }


    // ==========================================
    // 21. SETTINGS
    // ==========================================

    const savedThreshold = localStorage.getItem(SETTINGS_KEY);

    if (savedThreshold && latencyThreshold) {
        latencyThreshold.value = savedThreshold;
    }

    if (saveSettingsButton) {

        saveSettingsButton.addEventListener("click", function () {

            const value = Number(latencyThreshold.value);

            if (
                !Number.isFinite(value) ||
                value < 100 ||
                value > 60000
            ) {

                showMessage(
                    settingsMessage,
                    "Enter a threshold between 100 and 60000 ms.",
                    true
                );

                return;
            }

            localStorage.setItem(
                SETTINGS_KEY,
                String(value)
            );

            showMessage(
                settingsMessage,
                "Settings saved successfully."
            );

        });
    }


    // ==========================================
    // 22. INITIALIZE APPLICATION
    // ==========================================

    updateBodyVisibility();

    updateDashboard();

    renderHistory();

    updateReportButtons();

});
