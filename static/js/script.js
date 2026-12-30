
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // 1. GET HTML ELEMENTS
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
    // 4. DATE DISPLAY
    // =====================================

    if (currentDate) {

        const today = new Date();

        currentDate.textContent = today.toLocaleDateString(
            "en-IN",
            {
                day: "numeric",
                month: "long",
                year: "numeric"
            }
        );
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

            const pageName = this.dataset.page;

            if (pageName) {
                showPage(pageName);
            }

        });

    });

    document.querySelectorAll("[data-go]").forEach(button => {

        button.addEventListener("click", function () {

            showPage(this.dataset.go);

        });

    });


    // =====================================
    // 6. MOBILE SIDEBAR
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
    // 7. REQUEST METHOD VISIBILITY
    // =====================================

    function updateBodyVisibility() {

        if (!method || !bodyContainer) return;

        const selectedMethod = method.value.toUpperCase();

        if (
            selectedMethod === "POST" ||
            selectedMethod === "PUT" ||
            selectedMethod === "PATCH"
        ) {

            bodyContainer.style.display = "block";

        } else {

            bodyContainer.style.display = "none";

        }
    }

    if (method) {

        method.addEventListener(
            "change",
            updateBodyVisibility
        );

    }


    // =====================================
    // 8. HELPER FUNCTIONS
    // =====================================

    function escapeHTML(value) {

        return String(value ?? "").replace(
            /[&<>"']/g,
            function (character) {

                const entities = {
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#039;"
                };

                return entities[character];

            }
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

    function readJson(text) {

        try {

            return JSON.parse(text);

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
    // 9. BUG DETECTION DISPLAY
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
                    <h3>No bug detection results yet</h3>
                    <p>Run an API test to view detected issues.</p>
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
            }

            else if (Array.isArray(bugData.detected_issues)) {
                issues = bugData.detected_issues;
            }

            else if (Array.isArray(bugData.bugs)) {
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
    // 10. HISTORY STORAGE
    // =====================================

    function loadHistory() {

        try {

            testHistory = JSON.parse(
                localStorage.getItem(HISTORY_KEY)
            ) || [];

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
                data.response_body ?? data.response ?? null,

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

    }


    // =====================================
    // 11. RENDER HISTORY
    // =====================================

    function renderHistory() {

        if (!historyList) return;

        if (testHistory.length === 0) {

            historyList.innerHTML = `
                <div class="empty-state">
                    <h3>No testing history</h3>
                    <p>Your API testing activity will appear here.</p>
                </div>
            `;

            return;

        }

        historyList.innerHTML = testHistory.map(record => {

            const status = String(
                record.testing_status || "Unknown"
            );

            const isPassed =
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
                        isPassed ? "success" : "failed"
                    }">

                        ${escapeHTML(status)}

                    </span>

                </div>
            `;

        }).join("");

    }


    // =====================================
    // 12. DASHBOARD ANALYTICS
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

                issues +=
                    (bugs.issues || []).length +
                    (bugs.detected_issues || []).length +
                    (bugs.bugs || []).length;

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

    }


    // =====================================
    // 13. RECENT ACTIVITY
    // =====================================

    function updateRecentActivity() {

        const recentActivity =
            document.getElementById("recentActivity");

        if (!recentActivity) return;

        if (testHistory.length === 0) {

            recentActivity.innerHTML = `
                <div class="empty-state">
                    <p>No recent activity available.</p>
                </div>
            `;

            return;

        }

        recentActivity.innerHTML =
            testHistory.slice(0, 5).map(record => {

                return `
                    <div class="activity-item">

                        <div>
                            <h4>${escapeHTML(record.method)}
                            Request</h4>

                            <p>${escapeHTML(record.url)}</p>

                            <small>${escapeHTML(record.date)}</small>
                        </div>

                        <span>
                            ${escapeHTML(record.status_code)}
                        </span>

                    </div>
                `;

            }).join("");

    }


    // =====================================
    // 14. API TESTING
    // =====================================

    async function runApiTest() {

        if (isTesting) return;

        const url = apiUrl ? apiUrl.value.trim() : "";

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
            selectedMethod === "POST" ||
            selectedMethod === "PUT" ||
            selectedMethod === "PATCH"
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
            testButton.textContent = "Testing...";
        }

        if (loadingMessage) {
            loadingMessage.style.display = "block";
        }

        if (testingStage) {
            testingStage.style.display = "block";
        }

        if (responseOutput) {
            responseOutput.textContent = "Testing API...";
        }

        if (aiButton) {
            aiButton.disabled = true;
        }

        if (aiAnalysis) {
            aiAnalysis.innerHTML = "";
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

            if (testResult) {
                testResult.textContent = "Testing Failed";
            }

            if (statusResult) {
                statusResult.textContent = "Error";
            }

            displayBugDetection(null);

        } finally {

            isTesting = false;

            if (testButton) {
                testButton.disabled = false;
                testButton.textContent = "Run API Test";
            }

            if (loadingMessage) {
                loadingMessage.style.display = "none";
            }

        }

    }


    // =====================================
    // 15. DISPLAY TEST RESULTS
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

    if (testButton) {

        testButton.addEventListener(
            "click",
            runApiTest
        );

    }


    // =====================================
    // 16. CLEAR API TEST
    // =====================================

    if (clearButton) {

        clearButton.addEventListener("click", function () {

            if (apiUrl) apiUrl.value = "";

            if (requestBody) requestBody.value = "";

            if (responseOutput) {
                responseOutput.textContent =
                    "Your API response will appear here.";
            }

            if (statusResult) statusResult.textContent = "--";

            if (timeResult) timeResult.textContent = "--";

            if (testResult) testResult.textContent = "--";

            if (aiAnalysis) aiAnalysis.innerHTML = "";

            if (loadingMessage) {
                loadingMessage.style.display = "none";
            }

            if (testingStage) {
                testingStage.style.display = "none";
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
    // 17. GEMINI AI ANALYSIS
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
                aiButton.textContent = "Analyze with AI";

            }

        });

    }


    // =====================================
    // 18. REPORT BUTTONS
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

            const downloadUrl = window.URL.createObjectURL(blob);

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
    // 19. CLEAR HISTORY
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
    // 20. SETTINGS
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
    // 21. INITIALIZE APPLICATION
    // =====================================

    loadHistory();

    loadSettings();

    updateBodyVisibility();

    renderHistory();

    updateDashboard();

    updateReportButtons();

    displayBugDetection(null);

    // IMPORTANT: Dashboard opens as the first page.
    showPage("dashboard");

});
