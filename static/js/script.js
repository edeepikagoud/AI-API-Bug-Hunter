
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // 1. HTML ELEMENTS
    // =====================================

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

    const bugDetectionContent =
        document.getElementById("bugDetectionContent");

    const aiButton = document.getElementById("aiButton");
    const aiAnalysis = document.getElementById("aiAnalysis");

    const pdfButton = document.getElementById("pdfButton");
    const jsonButton = document.getElementById("jsonButton");
    const reportMessage = document.getElementById("reportMessage");

    const historyList = document.getElementById("historyList");
    const clearHistoryButton =
        document.getElementById("clearHistoryButton");

    const latencyThreshold =
        document.getElementById("latencyThreshold");

    const saveSettingsButton =
        document.getElementById("saveSettingsButton");

    const settingsMessage =
        document.getElementById("settingsMessage");


    // =====================================
    // 2. APPLICATION STATE
    // =====================================

    let lastTestData = null;
    let lastAiAnalysis = null;

    let isTesting = false;
    let isAnalyzing = false;

    let testHistory = [];

    const HISTORY_KEY = "apiBugHunterHistory";
    const SETTINGS_KEY = "apiBugHunterSettings";


    // =====================================
    // 3. INTRO SCREEN
    // =====================================

    function launchPlatform() {

        if (introScreen) {
            introScreen.classList.add("hide");
        }

        if (mainApp) {
            mainApp.classList.add("show");
        }

        showPage("dashboard");
    }

    if (launchButton) {
        launchButton.addEventListener("click", launchPlatform);
    }

    if (skipButton) {
        skipButton.addEventListener("click", launchPlatform);
    }


    // =====================================
    // 4. DATE
    // =====================================

    if (currentDate) {

        currentDate.textContent =
            new Date().toLocaleDateString("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric"
            });

    }


    // =====================================
    // 5. PAGE NAVIGATION
    // =====================================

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

        const targetPage =
            document.getElementById("page-" + pageName);

        if (!targetPage) {
            console.error("Page not found:", pageName);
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

        if (pageName === "reports") {
            updateReportButtons();
        }

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

    }

    navItems.forEach(item => {

        item.addEventListener("click", function () {

            if (this.dataset.page) {
                showPage(this.dataset.page);
            }

        });

    });

    document.querySelectorAll("[data-go]").forEach(button => {

        button.addEventListener("click", function () {
            showPage(this.dataset.go);
        });

    });


    // =====================================
    // 6. SIDEBAR
    // =====================================

    if (menuToggle) {

        menuToggle.addEventListener("click", function () {

            if (sidebar) {
                sidebar.classList.toggle("open");
            }

        });

    }

    if (closeSidebar) {

        closeSidebar.addEventListener("click", function () {

            if (sidebar) {
                sidebar.classList.remove("open");
            }

        });

    }


    // =====================================
    // 7. REQUEST BODY VISIBILITY
    // =====================================

    function updateBodyVisibility() {

        if (!method || !bodyContainer) return;

        const selectedMethod = method.value.toUpperCase();

        bodyContainer.style.display =
            ["POST", "PUT", "PATCH"].includes(selectedMethod)
                ? "block"
                : "none";

    }

    if (method) {
        method.addEventListener("change", updateBodyVisibility);
    }


    // =====================================
    // 8. HELPER FUNCTIONS
    // =====================================

    function escapeHTML(value) {

        return String(value ?? "").replace(
            /[&<>"']/g,
            character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            })[character]
        );

    }

    function formatResponse(data) {

        if (data === null || data === undefined) {
            return "No response data available.";
        }

        if (typeof data === "string") {
            return data;
        }

        try {
            return JSON.stringify(data, null, 4);
        } catch (error) {
            return String(data);
        }

    }

    function readJson(value) {

        try {
            return JSON.parse(value);
        } catch (error) {
            return null;
        }

    }

    function showMessage(element, message, type = "success") {

        if (!element) return;

        element.textContent = message;
        element.className = "message " + type;

    }


    // =====================================
    // 9. BUG DETECTION
    // =====================================

    function displayBugDetection(bugData) {

        if (!bugDetectionContent) return;

        if (
            !bugData ||
            (
                typeof bugData === "object" &&
                Object.keys(bugData).length === 0
            )
        ) {

            bugDetectionContent.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-shield-halved"></i>
                    <h4>Waiting for API test</h4>
                    <p>Detected bugs and validation results will appear here.</p>
                </div>
            `;

            return;

        }

        let issues = [];

        if (Array.isArray(bugData)) {

            issues = bugData;

        } else if (typeof bugData === "object") {

            if (Array.isArray(bugData.issues)) {
                issues = bugData.issues;
            } else if (Array.isArray(bugData.detected_issues)) {
                issues = bugData.detected_issues;
            } else if (Array.isArray(bugData.bugs)) {
                issues = bugData.bugs;
            }

        }

        if (issues.length > 0) {

            const issueHTML = issues.map((issue, index) => {

                const heading =
                    typeof issue === "object"
                        ? issue.title ||
                          issue.name ||
                          `Issue ${index + 1}`
                        : `Issue ${index + 1}`;

                const description =
                    typeof issue === "string"
                        ? issue
                        : issue.description ||
                          issue.message ||
                          issue.issue ||
                          JSON.stringify(issue);

                return `
                    <div class="bug-item">
                        <h4>${escapeHTML(heading)}</h4>
                        <p>${escapeHTML(description)}</p>
                    </div>
                `;

            }).join("");

            bugDetectionContent.innerHTML = `
                <div class="bug-summary">
                    <h3>${issues.length} issue(s) detected</h3>
                    ${issueHTML}
                </div>
            `;

        } else {

            bugDetectionContent.innerHTML = `
                <div class="bug-summary">
                    <h3>Bug Detection Information</h3>
                    <pre class="response-output">${escapeHTML(
                        formatResponse(bugData)
                    )}</pre>
                </div>
            `;

        }

    }


    // =====================================
    // 10. LOAD AND SAVE HISTORY
    // =====================================

    function loadHistory() {

        try {

            const saved = JSON.parse(
                localStorage.getItem(HISTORY_KEY)
            );

            testHistory = Array.isArray(saved) ? saved : [];

        } catch (error) {

            testHistory = [];

        }

    }

    function saveHistory(data) {

        const record = {

            id: Date.now(),

            date: new Date().toLocaleString(),

            url: data.url || "",

            method: data.method || "GET",

            testing_status:
                data.testing_status ||
                data.test_status ||
                "Unknown",

            status_code: data.status_code ?? "N/A",

            response_time_ms:
                data.response_time_ms ?? 0,

            response_size_bytes:
                data.response_size_bytes ?? 0,

            bug_detection:
                data.bug_detection ?? {},

            response_body:
                data.response_body ??
                data.response ??
                null,

            response_headers:
                data.response_headers ?? {},

            is_json: data.is_json ?? false

        };

        testHistory.unshift(record);

        testHistory = testHistory.slice(0, 100);

        localStorage.setItem(
            HISTORY_KEY,
            JSON.stringify(testHistory)
        );

        renderHistory();
        updateReportButtons();

    }


    // =====================================
    // 11. HISTORY DISPLAY
    // =====================================

    function renderHistory() {

        if (!historyList) return;

        if (testHistory.length === 0) {

            historyList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-clock-rotate-left"></i>
                    <h4>No test history</h4>
                    <p>Your completed API tests will be stored here.</p>
                </div>
            `;

            return;

        }

        historyList.innerHTML = testHistory.map(record => {

            const status = String(
                record.testing_status || "Unknown"
            );

            const passed =
                status.toLowerCase().includes("pass") ||
                status.toLowerCase().includes("success");

            return `
                <div class="history-item">

                    <div class="history-info">

                        <h3>${escapeHTML(record.url)}</h3>

                        <p>
                            ${escapeHTML(record.method)}
                            |
                            ${escapeHTML(record.date)}
                        </p>

                        <p>
                            HTTP Status:
                            ${escapeHTML(record.status_code)}
                        </p>

                        <p>
                            Response Time:
                            ${escapeHTML(record.response_time_ms)} ms
                        </p>

                    </div>

                    <span class="status-badge ${
                        passed ? "success" : "failed"
                    }">
                        ${escapeHTML(status)}
                    </span>

                </div>
            `;

        }).join("");

    }


    // =====================================
    // 12. DASHBOARD
    // =====================================

    function updateDashboard() {

        const totalTests =
            document.getElementById("totalTests");

        const passedTests =
            document.getElementById("passedTests");

        const failedTests =
            document.getElementById("failedTests");

        const totalIssues =
            document.getElementById("totalIssues");

        let passed = 0;
        let failed = 0;
        let issues = 0;

        testHistory.forEach(record => {

            const status = String(
                record.testing_status || ""
            ).toLowerCase();

            if (
                status.includes("pass") ||
                status.includes("success")
            ) {
                passed++;
            } else {
                failed++;
            }

            const bugs = record.bug_detection;

            if (Array.isArray(bugs)) {

                issues += bugs.length;

            } else if (bugs && typeof bugs === "object") {

                if (Array.isArray(bugs.issues)) {
                    issues += bugs.issues.length;
                } else if (Array.isArray(bugs.detected_issues)) {
                    issues += bugs.detected_issues.length;
                } else if (Array.isArray(bugs.bugs)) {
                    issues += bugs.bugs.length;
                }

            }

        });

        if (totalTests) {
            totalTests.textContent = testHistory.length;
        }

        if (passedTests) {
            passedTests.textContent = passed;
        }

        if (failedTests) {
            failedTests.textContent = failed;
        }

        if (totalIssues) {
            totalIssues.textContent = issues;
        }

        updateRecentActivity();

        updateDashboardCharts(passed, failed);

    }


    // =====================================
    // 13. RECENT ACTIVITY
    // =====================================

    function updateRecentActivity() {

        // Correct ID from your HTML:
        const recentActivity =
            document.getElementById("dashboardRecent");

        if (!recentActivity) return;

        if (testHistory.length === 0) {

            recentActivity.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-inbox"></i>
                    <h4>No activity yet</h4>
                    <p>Your recent API tests will appear here.</p>
                </div>
            `;

            return;

        }

        recentActivity.innerHTML =
            testHistory.slice(0, 5).map(record => {

                return `
                    <div class="activity-item">

                        <div>
                            <h4>${escapeHTML(record.method)} Request</h4>
                            <p>${escapeHTML(record.url)}</p>
                            <small>${escapeHTML(record.date)}</small>
                        </div>

                        <span>${escapeHTML(record.status_code)}</span>

                    </div>
                `;

            }).join("");

    }


    // =====================================
    // 14. DASHBOARD CHARTS
    // =====================================

    function updateDashboardCharts(passed, failed) {

        const total = passed + failed;

        const successRate =
            total > 0
                ? Math.round((passed / total) * 100)
                : 0;

        const successRateElement =
            document.getElementById("successRate");

        const successDonut =
            document.getElementById("successDonut");

        const chartPassed =
            document.getElementById("chartPassed");

        const chartFailed =
            document.getElementById("chartFailed");

        if (successRateElement) {
            successRateElement.textContent = successRate + "%";
        }

        if (successDonut) {

            successDonut.style.background =
                `conic-gradient(#8060e9 ${successRate}%, #eeeaf5 ${successRate}% 100%)`;

        }

        if (chartPassed) {
            chartPassed.textContent = passed;
        }

        if (chartFailed) {
            chartFailed.textContent = failed;
        }

        const responseTimes = testHistory
            .map(record => Number(record.response_time_ms))
            .filter(value => Number.isFinite(value) && value >= 0);

        const average =
            responseTimes.length > 0
                ? responseTimes.reduce((sum, value) => sum + value, 0) /
                  responseTimes.length
                : 0;

        const averageElement =
            document.getElementById("averageResponseTime");

        if (averageElement) {
            averageElement.textContent =
                Math.round(average) + " ms";
        }

        const responseChart =
            document.getElementById("responseChart");

        if (!responseChart) return;

        if (responseTimes.length === 0) {

            responseChart.innerHTML = `
                <div class="empty-chart">
                    Run API tests to see response-time analytics.
                </div>
            `;

            return;

        }

        const recentTimes = responseTimes.slice(0, 8);
        const maxTime = Math.max(...recentTimes, 1);

        responseChart.innerHTML = `
            <div class="simple-response-bars">
                ${recentTimes.map((time, index) => {

                    const height = Math.max(
                        8,
                        (time / maxTime) * 100
                    );

                    return `
                        <div class="response-bar-column">
                            <div class="response-bar-value">
                                ${Math.round(time)} ms
                            </div>
                            <div class="response-bar-track">
                                <div
                                    class="response-bar"
                                    style="height:${height}%"
                                ></div>
                            </div>
                            <small>${index + 1}</small>
                        </div>
                    `;

                }).join("")}
            </div>
        `;

    }


    // =====================================
    // 15. API TESTING
    // =====================================

    async function runApiTest() {

        if (isTesting) return;

        const url = apiUrl
            ? apiUrl.value.trim()
            : "";

        const selectedMethod = method
            ? method.value.toUpperCase()
            : "GET";

        if (!url) {

            alert("Please enter an API URL.");

            if (apiUrl) apiUrl.focus();

            return;

        }

        try {

            new URL(url);

        } catch (error) {

            alert("Please enter a valid API URL.");

            return;

        }

        let body = {};

        if (
            ["POST", "PUT", "PATCH"].includes(selectedMethod)
        ) {

            const bodyText = requestBody
                ? requestBody.value.trim()
                : "";

            if (bodyText) {

                body = readJson(bodyText);

                if (body === null) {

                    alert("Please enter valid JSON in Request Body.");

                    return;

                }

            }

        }

        isTesting = true;

        if (testButton) {
            testButton.disabled = true;
            testButton.innerHTML =
                '<i class="fa-solid fa-spinner fa-spin"></i> Testing...';
        }

        if (loadingMessage) {
            loadingMessage.style.display = "flex";
        }

        if (testingStage) {
            testingStage.textContent =
                "Analyzing endpoint response.";
        }

        if (responseOutput) {
            responseOutput.textContent = "Testing API...";
        }

        if (aiButton) {
            aiButton.disabled = true;
        }

        if (aiAnalysis) {
            aiAnalysis.innerHTML = `
                <div class="ai-empty-state">
                    <h3>Waiting for analysis</h3>
                    <p>Run a new API test before generating AI analysis.</p>
                </div>
            `;
        }

        lastAiAnalysis = null;

        try {

            const threshold = latencyThreshold
                ? Number(latencyThreshold.value) || 1500
                : 1500;

            const response = await fetch("/test-api", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({

                    url: url,

                    method: selectedMethod,

                    headers: {},

                    params: {},

                    body: body,

                    expected_status: 200,

                    expected_fields: [],

                    latency_threshold: threshold,

                    timeout: 10000

                })

            });

            const data = await response.json();

            if (!response.ok) {

                throw new Error(
                    data.error || "API testing request failed."
                );

            }

            lastTestData = data;

            displayTestResults(data);

            displayBugDetection(data.bug_detection);

            saveHistory({
                ...data,
                url: url,
                method: selectedMethod
            });

            if (aiButton) {
                aiButton.disabled = false;
            }

            updateDashboard();

        } catch (error) {

            console.error("API testing error:", error);

            if (responseOutput) {
                responseOutput.textContent =
                    "Error: " + error.message;
            }

            if (statusResult) {
                statusResult.textContent = "Error";
            }

            if (timeResult) {
                timeResult.textContent = "--";
            }

            if (testResult) {
                testResult.textContent = "Testing Failed";
            }

            displayBugDetection(null);

        } finally {

            isTesting = false;

            if (testButton) {
                testButton.disabled = false;
                testButton.innerHTML =
                    '<i class="fa-solid fa-play"></i> Execute API Test';
            }

            if (loadingMessage) {
                loadingMessage.style.display = "none";
            }

        }

    }

    if (testButton) {
        testButton.addEventListener("click", runApiTest);
    }


    // =====================================
    // 16. DISPLAY API RESULTS
    // =====================================

    function displayTestResults(data) {

        if (statusResult) {
            statusResult.textContent =
                data.status_code ?? "N/A";
        }

        if (timeResult) {
            timeResult.textContent =
                (data.response_time_ms ?? 0) + " ms";
        }

        if (testResult) {
            testResult.textContent =
                data.testing_status ||
                data.test_status ||
                "Completed";
        }

        if (responseOutput) {

            responseOutput.textContent = formatResponse(
                data.response_body ??
                data.response ??
                data.response_data ??
                data
            );

        }

    }


    // =====================================
    // 17. CLEAR TEST RESULTS
    // =====================================

    if (clearButton) {

        clearButton.addEventListener("click", function () {

            if (apiUrl) apiUrl.value = "";

            if (requestBody) requestBody.value = "";

            if (responseOutput) {
                responseOutput.textContent =
                    "Your API response will appear here after executing a test.";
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

            if (aiAnalysis) {
                aiAnalysis.innerHTML = `
                    <div class="ai-empty-state">
                        <h3>Ready for intelligent analysis</h3>
                        <p>Execute an API test first.</p>
                    </div>
                `;
            }

            lastTestData = null;
            lastAiAnalysis = null;

            displayBugDetection(null);

            if (aiButton) {
                aiButton.disabled = true;
            }

        });

    }


    // =====================================
    // 18. GEMINI AI ANALYSIS
    // =====================================

    if (aiButton) {

        aiButton.addEventListener("click", async function () {

            if (!lastTestData) {

                alert("Please run an API test first.");

                return;

            }

            if (isAnalyzing) return;

            isAnalyzing = true;

            aiButton.disabled = true;
            aiButton.textContent = "Analyzing...";

            if (aiAnalysis) {

                aiAnalysis.innerHTML = `
                    <p>Gemini AI is analyzing your API results...</p>
                `;

            }

            try {

                const response = await fetch("/analyze-api", {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({

                        bug_detection:
                            lastTestData.bug_detection || {},

                        status_code:
                            lastTestData.status_code ?? 0,

                        response_time_ms:
                            lastTestData.response_time_ms ?? 0

                    })

                });

                const data = await response.json();

                if (!response.ok) {

                    throw new Error(
                        data.error || "AI analysis failed."
                    );

                }

                lastAiAnalysis =
                    data.analysis ||
                    data.result ||
                    data.message ||
                    formatResponse(data);

                if (aiAnalysis) {

                    aiAnalysis.innerHTML = `
                        <div class="ai-result">
                            <h3>AI Analysis Completed</h3>
                            <pre class="response-output">${escapeHTML(
                                lastAiAnalysis
                            )}</pre>
                        </div>
                    `;

                }

                showPage("ai");

            } catch (error) {

                console.error("AI analysis error:", error);

                if (aiAnalysis) {

                    aiAnalysis.innerHTML = `
                        <div class="error-message">
                            ${escapeHTML(error.message)}
                        </div>
                    `;

                }

            } finally {

                isAnalyzing = false;

                aiButton.disabled = false;
                aiButton.innerHTML =
                    '<i class="fa-solid fa-brain"></i> Generate AI Analysis';

            }

        });

    }


    // =====================================
    // 19. REPORTS
    // =====================================

    function updateReportButtons() {

        const hasData = testHistory.length > 0;

        if (pdfButton) {
            pdfButton.disabled = !hasData;
        }

        if (jsonButton) {
            jsonButton.disabled = !hasData;
        }

    }

    async function downloadReport(type) {

        if (testHistory.length === 0) {

            alert("Please run an API test before downloading a report.");

            return;

        }

        showMessage(
            reportMessage,
            "Generating report...",
            "info"
        );

        try {

            const response = await fetch(
                "/download-report/" + type,
                {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({

                        history: testHistory,

                        last_test: lastTestData,

                        ai_analysis: lastAiAnalysis

                    })

                }
            );

            if (!response.ok) {

                let errorMessage = "Report generation failed.";

                try {

                    const errorData = await response.json();

                    errorMessage =
                        errorData.error || errorMessage;

                } catch (error) {
                    // Keep default error message.
                }

                throw new Error(errorMessage);

            }

            const blob = await response.blob();

            const downloadUrl =
                window.URL.createObjectURL(blob);

            const link = document.createElement("a");

            link.href = downloadUrl;

            link.download =
                type === "pdf"
                    ? "API_Bug_Hunter_Report.pdf"
                    : "API_Bug_Hunter_Report.json";

            document.body.appendChild(link);

            link.click();

            link.remove();

            window.URL.revokeObjectURL(downloadUrl);

            showMessage(
                reportMessage,
                "Report downloaded successfully.",
                "success"
            );

        } catch (error) {

            console.error("Report error:", error);

            showMessage(
                reportMessage,
                error.message,
                "error"
            );

        }

    }

    if (pdfButton) {
        pdfButton.addEventListener("click", function () {
            downloadReport("pdf");
        });
    }

    if (jsonButton) {
        jsonButton.addEventListener("click", function () {
            downloadReport("json");
        });
    }


    // =====================================
    // 20. CLEAR HISTORY
    // =====================================

    if (clearHistoryButton) {

        clearHistoryButton.addEventListener("click", function () {

            const confirmClear = confirm(
                "Are you sure you want to clear all testing history?"
            );

            if (!confirmClear) return;

            testHistory = [];

            localStorage.removeItem(HISTORY_KEY);

            renderHistory();

            updateDashboard();

            updateReportButtons();

        });

    }


    // =====================================
    // 21. SETTINGS
    // =====================================

    function loadSettings() {

        let settings = {};

        try {

            settings = JSON.parse(
                localStorage.getItem(SETTINGS_KEY)
            ) || {};

        } catch (error) {

            settings = {};

        }

        if (latencyThreshold) {

            latencyThreshold.value =
                settings.latencyThreshold || 1500;

        }

    }

    if (saveSettingsButton) {

        saveSettingsButton.addEventListener(
            "click",
            function () {

                const threshold = latencyThreshold
                    ? Number(latencyThreshold.value)
                    : 1500;

                if (
                    !Number.isFinite(threshold) ||
                    threshold <= 0
                ) {

                    showMessage(
                        settingsMessage,
                        "Enter a valid response-time threshold.",
                        "error"
                    );

                    return;

                }

                localStorage.setItem(
                    SETTINGS_KEY,
                    JSON.stringify({
                        latencyThreshold: threshold
                    })
                );

                showMessage(
                    settingsMessage,
                    "Settings saved successfully.",
                    "success"
                );

            }
        );

    }


    // =====================================
    // 22. INITIALIZE APPLICATION
    // =====================================

    loadHistory();

    loadSettings();

    updateBodyVisibility();

    renderHistory();

    updateDashboard();

    updateReportButtons();

    displayBugDetection(null);

    // Dashboard is the first active page.
    showPage("dashboard");

});
