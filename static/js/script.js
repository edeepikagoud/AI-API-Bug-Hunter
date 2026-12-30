
document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 1. ELEMENT REFERENCES
    // ==========================================

    const get = id => document.getElementById(id);

    const introScreen = get("introScreen");
    const mainApp = get("mainApp");
    const launchButton = get("launchButton");
    const skipButton = get("skipButton");

    const sidebar = get("sidebar");
    const menuToggle = get("menuToggle");
    const closeSidebar = get("closeSidebar");

    const pageTitle = get("pageTitle");
    const currentDate = get("currentDate");

    const apiUrl = get("apiUrl");
    const method = get("method");
    const requestBody = get("requestBody");
    const bodyContainer = get("bodyContainer");

    const testButton = get("testButton");
    const clearButton = get("clearButton");
    const loadingMessage = get("loadingMessage");
    const testingStage = get("testingStage");

    const statusResult = get("statusResult");
    const timeResult = get("timeResult");
    const testResult = get("testResult");
    const responseOutput = get("responseOutput");

    const aiButton = get("aiButton");
    const aiAnalysis = get("aiAnalysis");

    const pdfButton = get("pdfButton");
    const jsonButton = get("jsonButton");
    const reportMessage = get("reportMessage");

    const historyList = get("historyList");
    const clearHistoryButton = get("clearHistoryButton");

    const latencyThreshold = get("latencyThreshold");
    const saveSettingsButton = get("saveSettingsButton");
    const settingsMessage = get("settingsMessage");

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
        const saved = JSON.parse(
            localStorage.getItem(HISTORY_KEY) || "[]"
        );

        history = Array.isArray(saved) ? saved : [];

    } catch (error) {
        history = [];
    }

    // ==========================================
    // 3. HELPER FUNCTIONS
    // ==========================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function formatResponse(value) {

        if (value === undefined || value === null) {
            return "No response body returned.";
        }

        if (typeof value === "string") {
            try {
                return JSON.stringify(JSON.parse(value), null, 2);
            } catch {
                return value;
            }
        }

        try {
            return JSON.stringify(value, null, 2);
        } catch {
            return String(value);
        }
    }

    async function readJson(response) {

        const text = await response.text();

        try {
            return text ? JSON.parse(text) : {};
        } catch {
            throw new Error(
                "The server returned an invalid response: " +
                text.substring(0, 500)
            );
        }
    }

    function showMessage(element, message, isError = false) {

        if (!element) return;

        element.textContent = message;
        element.style.color = isError ? "#df6478" : "#8060e9";
    }

    function setButtonLoading(button, loading, label) {

        if (!button) return;

        if (loading) {
            button.dataset.originalText = button.innerHTML;
            button.disabled = true;
            button.innerHTML =
                `<i class="fa-solid fa-spinner fa-spin"></i> ${label}`;
        } else {
            button.disabled = false;
            button.innerHTML =
                button.dataset.originalText || button.innerHTML;
        }
    }

    // ==========================================
    // 4. CINEMATIC INTRO / LAUNCH PLATFORM
    // ==========================================

    function launchPlatform() {

        if (!introScreen || !mainApp) {
            console.error(
                "Intro screen or main application element is missing."
            );
            return;
        }

        console.log("Launch Platform clicked.");

        // Hide the intro screen reliably.
        introScreen.classList.add("hide");
        introScreen.style.opacity = "0";
        introScreen.style.visibility = "hidden";
        introScreen.style.pointerEvents = "none";

        // Show the main application.
        mainApp.classList.add("show");
        mainApp.style.display = "flex";
        mainApp.style.visibility = "visible";
        mainApp.style.opacity = "1";

        // Remove intro after transition.
        window.setTimeout(() => {
            introScreen.style.display = "none";
        }, 700);

        updateDashboard();

        console.log("Bug Hunter dashboard opened.");
    }

    if (launchButton) {
        launchButton.addEventListener("click", launchPlatform);
    }

    if (skipButton) {
        skipButton.addEventListener("click", launchPlatform);
    }

    // ==========================================
    // 5. DATE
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
    // 6. NAVIGATION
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

        const target = get("page-" + pageName);

        if (!target) {
            console.warn("Page not found:", pageName);
            return;
        }

        pages.forEach(page => {
            page.classList.remove("active");
        });

        target.classList.add("active");

        navItems.forEach(item => {
            item.classList.toggle(
                "active",
                item.dataset.page === pageName
            );
        });

        if (pageTitle) {
            pageTitle.textContent =
                pageNames[pageName] || "Dashboard";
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
        menuToggle.addEventListener("click", () => {
            sidebar.classList.toggle("open");
        });
    }

    if (closeSidebar && sidebar) {
        closeSidebar.addEventListener("click", () => {
            sidebar.classList.remove("open");
        });
    }

    // ==========================================
    // 7. HTTP METHOD BODY VISIBILITY
    // ==========================================

    function updateBodyVisibility() {

        if (!method || !bodyContainer) return;

        const selected = method.value.toUpperCase();

        bodyContainer.style.display =
            ["POST", "PUT", "PATCH"].includes(selected)
                ? "block"
                : "none";
    }

    if (method) {
        method.addEventListener("change", updateBodyVisibility);
        updateBodyVisibility();
    }

    // ==========================================
    // 8. ANALYSIS DISPLAY
    // ==========================================

    function displayAnalysis(content) {

        if (!aiAnalysis) return;

        const lines = String(content || "").split("\n");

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

                html +=
                    `<h3>${escapeHTML(
                        trimmed.replace(/^#{1,3}\s+/, "")
                    )}</h3>`;

                return;
            }

            if (/^[-*]\s+/.test(trimmed)) {

                if (!inList) {
                    html += "<ul>";
                    inList = true;
                }

                html +=
                    `<li>${escapeHTML(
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

        if (inList) html += "</ul>";

        aiAnalysis.innerHTML =
            html || "<p>No analysis content was returned.</p>";
    }

    // ==========================================
    // 9. HISTORY
    // ==========================================

    function saveHistory(data) {

        const record = {
            id: Date.now(),

            date: new Date().toLocaleString("en-IN"),

            url: data.url || "",
            method: data.method || "GET",

            testing_status: data.testing_status || "Failed",

            status_code: data.status_code ?? "N/A",

            response_time_ms:
                Number(data.response_time_ms) || 0,

            response_size_bytes:
                Number(data.response_size_bytes) || 0,

            bug_detection: data.bug_detection || {},

            response_body:
                data.response_body ?? null,

            response_headers:
                data.response_headers || {},

            is_json: data.is_json ?? false,

            ai_analysis: null
        };

        history.unshift(record);
        history = history.slice(0, 50);

        try {
            localStorage.setItem(
                HISTORY_KEY,
                JSON.stringify(history)
            );
        } catch (error) {
            console.error("History storage error:", error);
        }

        return record;
    }

    function persistHistory() {

        try {
            localStorage.setItem(
                HISTORY_KEY,
                JSON.stringify(history)
            );
        } catch (error) {
            console.error("History update error:", error);
        }
    }

    function isPassed(record) {

        const status = String(
            record.testing_status || ""
        ).toLowerCase();

        return ["passed", "pass", "success"].includes(status);
    }

    function countIssues(record) {

        const bugs = record.bug_detection || {};

        if (Array.isArray(bugs)) return bugs.length;

        if (typeof bugs.issue_count === "number") {
            return bugs.issue_count;
        }

        if (Array.isArray(bugs.issues)) {
            return bugs.issues.length;
        }

        if (Array.isArray(bugs.detected_issues)) {
            return bugs.detected_issues.length;
        }

        return 0;
    }

    // ==========================================
    // 10. DASHBOARD COUNTERS
    // ==========================================

    function animateCounter(element, target) {

        if (!element) return;

        const finalValue = Number(target) || 0;
        const duration = 650;
        const start = performance.now();

        function update(now) {

            const progress = Math.min(
                (now - start) / duration,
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

    function updateAnalytics() {

        const total = history.length;

        const passed = history.filter(isPassed).length;
        const failed = total - passed;

        const successRate = total
            ? Math.round((passed / total) * 100)
            : 0;

        const averageTime = total
            ? Math.round(
                history.reduce(
                    (sum, record) =>
                        sum + (Number(record.response_time_ms) || 0),
                    0
                ) / total
            )
            : 0;

        const donut = get("successDonut");

        if (donut) {

            donut.style.background = total
                ? `conic-gradient(
                    #20b985 0% ${successRate}%,
                    #ef6478 ${successRate}% 100%
                )`
                : "conic-gradient(#eeeaf5 0% 100%)";
        }

        if (get("successRate")) {
            get("successRate").textContent = successRate + "%";
        }

        if (get("chartPassed")) {
            get("chartPassed").textContent = passed;
        }

        if (get("chartFailed")) {
            get("chartFailed").textContent = failed;
        }

        if (get("averageResponseTime")) {
            get("averageResponseTime").textContent =
                averageTime + " ms";
        }

        const responseChart = get("responseChart");

        if (!responseChart) return;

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
            ...recent.map(item =>
                Number(item.response_time_ms) || 0
            ),
            1
        );

        responseChart.innerHTML = recent.map((record, index) => {

            const time =
                Number(record.response_time_ms) || 0;

            const height = Math.max(
                5,
                (time / maximum) * 100
            );

            return `
                <div class="chart-bar-group" title="${time} ms">
                    <div class="chart-bar"
                         style="height:${height}px"></div>
                    <span>${index + 1}</span>
                </div>
            `;
        }).join("");
    }

    function updateDashboard() {

        const total = history.length;
        const passed = history.filter(isPassed).length;
        const failed = total - passed;

        const issues = history.reduce(
            (sum, record) => sum + countIssues(record),
            0
        );

        animateCounter(get("totalTests"), total);
        animateCounter(get("passedTests"), passed);
        animateCounter(get("failedTests"), failed);
        animateCounter(get("totalIssues"), issues);

        updateAnalytics();

        const recentElement = get("dashboardRecent");

        if (!recentElement) return;

        if (!history.length) {

            recentElement.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-inbox"></i>
                    <h4>No activity yet</h4>
                    <p>Your recent API tests will appear here.</p>
                </div>
            `;

            return;
        }

        recentElement.innerHTML = history.slice(0, 5)
            .map(record => {

                const passedTest = isPassed(record);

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
                            <strong>
                                ${escapeHTML(record.method)} API Request
                            </strong>
                            <span>${escapeHTML(record.url)}</span>
                        </div>

                        <span class="recent-status ${
                            passedTest ? "status-passed" : "status-failed"
                        }">
                            ${passedTest ? "PASSED" : "FAILED"}
                        </span>

                    </div>
                `;
            }).join("");
    }

    // ==========================================
    // 11. HISTORY DISPLAY
    // ==========================================

    function renderHistory() {

        if (!historyList) return;

        if (!history.length) {

            historyList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-clock-rotate-left"></i>
                    <h4>No test history</h4>
                    <p>Your completed API tests will appear here.</p>
                </div>
            `;

            return;
        }

        historyList.innerHTML = history.map(record => {

            const passedTest = isPassed(record);

            return `
                <div class="history-item">

                    <div class="history-info">
                        <strong>
                            ${escapeHTML(record.method)} —
                            ${escapeHTML(record.url)}
                        </strong>
                        <span>${escapeHTML(record.date)}</span>
                    </div>

                    <div class="history-meta">

                        <span>
                            Status: ${escapeHTML(record.status_code)}
                        </span>

                        <span>
                            ${Number(record.response_time_ms) || 0} ms
                        </span>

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
                        item =>
                            String(item.id) ===
                            this.dataset.historyId
                    );

                    if (!record) return;

                    lastTestData = record;
                    lastAiAnalysis = record.ai_analysis || null;

                    if (apiUrl) apiUrl.value = record.url;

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

                    if (lastAiAnalysis) {
                        displayAnalysis(lastAiAnalysis);
                    }

                    updateReportButtons();
                    showPage("testing");
                });
            });
    }

    if (clearHistoryButton) {

        clearHistoryButton.addEventListener("click", function () {

            if (!history.length) return;

            if (!confirm(
                "Are you sure you want to clear all test history?"
            )) return;

            history = [];

            localStorage.removeItem(HISTORY_KEY);

            renderHistory();
            updateDashboard();
        });
    }

    // ==========================================
    // 12. REPORT DOWNLOADS
    // ==========================================

    function updateReportButtons() {

        const enabled = Boolean(lastTestData);

        if (pdfButton) pdfButton.disabled = !enabled;
        if (jsonButton) jsonButton.disabled = !enabled;
    }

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

        setButtonLoading(button, true, "Preparing...");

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

            setTimeout(() => {
                URL.revokeObjectURL(downloadUrl);
            }, 1000);

            showMessage(
                reportMessage,
                "Report downloaded successfully."
            );

        } catch (error) {

            console.error("Report error:", error);

            showMessage(
                reportMessage,
                error.message,
                true
            );

        } finally {
            setButtonLoading(button, false);
            updateReportButtons();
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
    // 13. API TESTING
    // ==========================================

    if (testButton) {

        testButton.addEventListener("click", async function () {

            if (isTesting) return;

            if (!apiUrl || !method) {
                alert("API testing form elements are missing.");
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

            if (["POST", "PUT", "PATCH"].includes(selectedMethod)) {

                const bodyText = requestBody?.value.trim() || "";

                if (bodyText) {

                    try {
                        parsedBody = JSON.parse(bodyText);
                    } catch {
                        alert(
                            "Invalid JSON request body. Please correct it."
                        );
                        requestBody.focus();
                        return;
                    }
                }
            }

            isTesting = true;

            setButtonLoading(testButton, true, "Testing...");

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

                if (!response.ok || data.success === false) {

                    throw new Error(
                        data.error ||
                        data.message ||
                        "The API testing request failed."
                    );
                }

                // Save actual backend response.
                const record = saveHistory(data);

                lastTestData = record;

                // Update results.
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
                        "API test completed.";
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

                if (testingStage) {
                    testingStage.textContent =
                        "API testing could not be completed.";
                }

                alert("API testing failed: " + error.message);

            } finally {

                isTesting = false;

                setButtonLoading(testButton, false);

                if (loadingMessage) {
                    loadingMessage.style.display = "none";
                }
            }
        });
    }

    // ==========================================
    // 14. CLEAR TEST FORM
    // ==========================================

    if (clearButton) {

        clearButton.addEventListener("click", function () {

            if (isTesting || isAnalyzing) return;

            if (apiUrl) apiUrl.value = "";

            if (method) {
                method.value = "GET";
                updateBodyVisibility();
            }

            if (requestBody) requestBody.value = "";

            if (statusResult) statusResult.textContent = "--";
            if (timeResult) timeResult.textContent = "--";
            if (testResult) testResult.textContent = "Waiting";

            if (responseOutput) {
                responseOutput.textContent =
                    "Your API response will appear here after executing a test.";
            }

            lastTestData = null;
            lastAiAnalysis = null;

            if (aiButton) aiButton.disabled = true;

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

            showMessage(reportMessage, "");
        });
    }

    // ==========================================
    // 15. GEMINI AI ANALYSIS
    // ==========================================

    if (aiButton) {

        aiButton.addEventListener("click", async function () {

            if (!lastTestData || isAnalyzing) return;

            isAnalyzing = true;

            setButtonLoading(aiButton, true, "Analyzing...");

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

                // Send the full test context to the backend.
                const payload = {

                    bug_detection:
                        lastTestData.bug_detection || {},

                    status_code:
                        lastTestData.status_code ?? "N/A",

                    response_time:
                        lastTestData.response_time_ms ?? 0,

                    response_time_ms:
                        lastTestData.response_time_ms ?? 0,

                    testing_status:
                        lastTestData.testing_status || "Completed",

                    response_body:
                        lastTestData.response_body ?? null,

                    method:
                        lastTestData.method || "GET",

                    url:
                        lastTestData.url || ""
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

                // Support the backend response structure.
                const result =
                    data.ai_analysis ||
                    data.analysis_result ||
                    data;

                if (result.success === false) {
                    throw new Error(
                        result.error || "Gemini analysis failed."
                    );
                }

                const analysisText =
                    result.analysis ||
                    result.text ||
                    data.analysis;

                if (!analysisText) {
                    throw new Error(
                        "The server did not return AI analysis text."
                    );
                }

                lastAiAnalysis = analysisText;

                displayAnalysis(lastAiAnalysis);

                // Save AI analysis with the corresponding history record.
                const historyRecord = history.find(
                    item => item.id === lastTestData.id
                );

                if (historyRecord) {
                    historyRecord.ai_analysis = lastAiAnalysis;
                    persistHistory();
                }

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

                setButtonLoading(aiButton, false);

                aiButton.disabled = !lastTestData;
            }
        });
    }

    // ==========================================
    // 16. SETTINGS
    // ==========================================

    const savedThreshold =
        localStorage.getItem(SETTINGS_KEY);

    if (savedThreshold && latencyThreshold) {
        latencyThreshold.value = savedThreshold;
    }

    if (saveSettingsButton) {

        saveSettingsButton.addEventListener("click", function () {

            const value = Number(latencyThreshold?.value);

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
    // 17. INITIALIZE APPLICATION
    // ==========================================

    updateBodyVisibility();

    updateDashboard();

    renderHistory();

    updateReportButtons();

    console.log("AI API Bug Hunter JavaScript initialized.");

});
