
document.addEventListener("DOMContentLoaded", () => {

    /* =====================================
       ELEMENTS
    ===================================== */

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
    const dashboardRecent = document.getElementById("dashboardRecent");
    const clearHistoryButton = document.getElementById("clearHistoryButton");

    const latencyThreshold = document.getElementById("latencyThreshold");
    const saveSettingsButton = document.getElementById("saveSettingsButton");
    const settingsMessage = document.getElementById("settingsMessage");

    /* =====================================
       APPLICATION STATE
    ===================================== */

    let lastTestData = null;
    let lastAiData = null;
    let isTesting = false;
    let isAnalyzing = false;

    const HISTORY_KEY = "bugHunterHistory";
    const SETTINGS_KEY = "bugHunterSettings";

    let history = loadHistory();


    /* =====================================
       UTILITIES
    ===================================== */

    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }


    function loadHistory() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(HISTORY_KEY) || "[]"
            );

            return Array.isArray(saved) ? saved : [];
        } catch (error) {
            console.error("History loading error:", error);
            return [];
        }
    }


    function saveHistory() {
        try {
            localStorage.setItem(
                HISTORY_KEY,
                JSON.stringify(history)
            );
        } catch (error) {
            console.error("History saving error:", error);
        }
    }


    function getSettings() {
        try {
            return JSON.parse(
                localStorage.getItem(SETTINGS_KEY) || "{}"
            );
        } catch {
            return {};
        }
    }


    function formatDate(dateValue) {
        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Unknown date";
        }

        return date.toLocaleString();
    }


    function showMessage(element, message, type = "success") {
        if (!element) return;

        element.textContent = message;
        element.className = `${element.id} ${type}`;

        setTimeout(() => {
            element.textContent = "";
            element.className = element.id;
        }, 4000);
    }


    function setLoading(loading, message = "Analyzing endpoint response.") {
        loadingMessage.style.display = loading ? "flex" : "none";
        testButton.disabled = loading;

        if (testingStage) {
            testingStage.textContent = message;
        }
    }


    async function readResponse(response) {
        const contentType = response.headers.get("content-type") || "";

        if (contentType.includes("application/json")) {
            return await response.json();
        }

        const text = await response.text();

        try {
            return JSON.parse(text);
        } catch {
            return text;
        }
    }


    function displayJSON(element, value) {
        element.textContent = typeof value === "string"
            ? value
            : JSON.stringify(value, null, 2);
    }


    /* =====================================
       INTRO SCREEN
    ===================================== */

    function launchApplication() {
        introScreen.classList.add("intro-hidden");
        mainApp.classList.add("app-visible");

        setTimeout(() => {
            introScreen.style.display = "none";
        }, 700);

        updateDashboard();
    }

    launchButton.addEventListener("click", launchApplication);
    skipButton.addEventListener("click", launchApplication);


    /* =====================================
       DATE
    ===================================== */

    if (currentDate) {
        currentDate.textContent = new Date().toLocaleDateString(
            undefined,
            {
                day: "numeric",
                month: "short",
                year: "numeric"
            }
        );
    }


    /* =====================================
       PAGE NAVIGATION
    ===================================== */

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

        pageTitle.textContent = titles[page] || "Dashboard";

        sidebar.classList.remove("sidebar-open");

        if (page === "dashboard") updateDashboard();
        if (page === "history") renderHistory();
    }


    document.querySelectorAll(".nav-item").forEach(button => {
        button.addEventListener("click", () => {
            showPage(button.dataset.page);
        });
    });


    document.querySelectorAll("[data-go]").forEach(button => {
        button.addEventListener("click", () => {
            showPage(button.dataset.go);
        });
    });


    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("sidebar-open");
    });


    closeSidebar.addEventListener("click", () => {
        sidebar.classList.remove("sidebar-open");
    });


    /* =====================================
       REQUEST BODY VISIBILITY
    ===================================== */

    function updateBodyVisibility() {
        const selectedMethod = method.value;

        bodyContainer.style.display =
            selectedMethod === "POST" || selectedMethod === "PUT"
                ? "block"
                : "none";
    }

    method.addEventListener("change", updateBodyVisibility);
    updateBodyVisibility();


    /* =====================================
       API TESTING
    ===================================== */

    testButton.addEventListener("click", executeAPITest);


    async function executeAPITest() {

        if (isTesting) return;

        const url = apiUrl.value.trim();
        const selectedMethod = method.value;

        if (!url) {
            alert("Please enter an API endpoint URL.");
            apiUrl.focus();
            return;
        }

        if (!/^https?:\/\/.+/i.test(url)) {
            alert("Please enter a valid HTTP or HTTPS URL.");
            apiUrl.focus();
            return;
        }

        let body = null;

        if (selectedMethod === "POST" || selectedMethod === "PUT") {
            const bodyText = requestBody.value.trim();

            if (bodyText) {
                try {
                    body = JSON.parse(bodyText);
                } catch {
                    alert("Your request body is not valid JSON.");
                    requestBody.focus();
                    return;
                }
            }
        }

        const savedSettings = getSettings();

        const threshold = Number(
            savedSettings.latencyThreshold || 1500
        );

        isTesting = true;
        setLoading(true, "Sending request to the API endpoint...");

        testButton.disabled = true;
        aiButton.disabled = true;
        pdfButton.disabled = true;
        jsonButton.disabled = true;

        lastTestData = null;
        lastAiData = null;

        aiAnalysis.innerHTML = `
            <div class="ai-empty-state">
                <div class="ai-empty-icon">
                    <i class="fa-solid fa-lightbulb"></i>
                </div>
                <h3>Waiting for a new test</h3>
                <p>Generate AI analysis after the API test completes.</p>
            </div>
        `;

        statusResult.textContent = "Testing";
        timeResult.textContent = "--";
        testResult.textContent = "Running";
        responseOutput.textContent = "Waiting for API response...";

        showPage("testing");

        try {
            const response = await fetch("/test-api", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    url: url,
                    method: selectedMethod,
                    body: body,
                    latency_threshold: threshold
                })
            });

            const data = await readResponse(response);

            if (!response.ok || !data.success) {
                throw new Error(
                    data.error || "API testing failed."
                );
            }

            lastTestData = data;

            displayTestResults(data);

            saveTestToHistory(data);

            aiButton.disabled = false;
            pdfButton.disabled = false;
            jsonButton.disabled = false;

            updateDashboard();

        } catch (error) {
            console.error("API testing error:", error);

            statusResult.textContent = "Error";
            timeResult.textContent = "--";
            testResult.textContent = "Failed";

            responseOutput.textContent = error.message;

            aiAnalysis.innerHTML = `
                <div class="ai-empty-state">
                    <div class="ai-empty-icon">
                        <i class="fa-solid fa-circle-exclamation"></i>
                    </div>
                    <h3>API testing could not be completed</h3>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;

            alert(error.message);

        } finally {
            isTesting = false;
            setLoading(false);
            testButton.disabled = false;
        }
    }


    function displayTestResults(data) {

        statusResult.textContent =
            `${data.status_code} ${data.status_message || ""}`;

        timeResult.textContent =
            `${Number(data.response_time_ms).toFixed(2)} ms`;

        testResult.textContent = data.testing_status;

        testResult.className =
            data.testing_status === "Passed"
                ? "passed"
                : "failed";

        displayJSON(responseOutput, data.response_body);
    }


    /* =====================================
       CLEAR TEST FORM
    ===================================== */

    clearButton.addEventListener("click", () => {

        if (isTesting || isAnalyzing) return;

        apiUrl.value = "";
        method.value = "GET";
        requestBody.value = "";

        updateBodyVisibility();

        statusResult.textContent = "--";
        timeResult.textContent = "--";
        testResult.textContent = "Waiting";

        responseOutput.textContent =
            "Your API response will appear here after executing a test.";

        lastTestData = null;
        lastAiData = null;

        aiButton.disabled = true;
        pdfButton.disabled = true;
        jsonButton.disabled = true;

        aiAnalysis.innerHTML = `
            <div class="ai-empty-state">
                <div class="ai-empty-icon">
                    <i class="fa-solid fa-lightbulb"></i>
                </div>
                <h3>Ready for intelligent analysis</h3>
                <p>Execute an API test first to generate AI analysis.</p>
            </div>
        `;
    });


    /* =====================================
       GEMINI AI ANALYSIS
    ===================================== */

    aiButton.addEventListener("click", generateAIAnalysis);


    async function generateAIAnalysis() {

        if (!lastTestData || isAnalyzing) return;

        isAnalyzing = true;
        aiButton.disabled = true;

        aiAnalysis.innerHTML = `
            <div class="ai-empty-state">
                <div class="loading-spinner"></div>
                <h3>Gemini is analyzing your API...</h3>
                <p>Examining the test results and response information.</p>
            </div>
        `;

        try {
            const payload = {
                bug_detection: lastTestData.bug_detection || {},
                status_code: lastTestData.status_code,
                response_time_ms: lastTestData.response_time_ms,
                testing_status: lastTestData.testing_status,
                response_body: lastTestData.response_body,
                method: lastTestData.method || method.value || "GET",
                url: lastTestData.url || apiUrl.value.trim()
            };

            const response = await fetch("/analyze-api", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            const data = await readResponse(response);

            if (!response.ok || !data.success) {
                throw new Error(
                    data.error || "Gemini analysis failed."
                );
            }

            lastAiData = data.ai_analysis;

            displayAIAnalysis(lastAiData);

        } catch (error) {
            console.error("AI analysis error:", error);

            aiAnalysis.innerHTML = `
                <div class="ai-empty-state">
                    <div class="ai-empty-icon">
                        <i class="fa-solid fa-triangle-exclamation"></i>
                    </div>
                    <h3>AI analysis could not be completed</h3>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;

        } finally {
            isAnalyzing = false;
            aiButton.disabled = false;
        }
    }


    function displayAIAnalysis(aiData) {

        const analysisText = aiData?.analysis;

        if (!analysisText) {
            throw new Error(
                aiData?.error || "No AI analysis was returned."
            );
        }

        const formattedText = escapeHTML(analysisText)
            .replace(/^### (.*)$/gm, "<h3>$1</h3>")
            .replace(/^## (.*)$/gm, "<h3>$1</h3>")
            .replace(/^# (.*)$/gm, "<h2>$1</h2>")
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
            .replace(/\n/g, "<br>");

        aiAnalysis.innerHTML = `
            <div class="ai-result-content">
                <div class="ai-result-heading">
                    <i class="fa-solid fa-brain"></i>
                    <div>
                        <strong>AI Analysis Completed</strong>
                        <span>Gemini-powered API diagnostics</span>
                    </div>
                </div>

                <div class="ai-result-text">
                    ${formattedText}
                </div>
            </div>
        `;

        showPage("ai");
    }


    /* =====================================
       HISTORY
    ===================================== */

    function saveTestToHistory(data) {

        const record = {
            id: Date.now(),
            url: data.url,
            method: data.method,
            testing_status: data.testing_status,
            status_code: data.status_code,
            response_time_ms: data.response_time_ms,
            response_size_bytes: data.response_size_bytes,
            response_body: data.response_body,
            bug_detection: data.bug_detection,
            is_json: data.is_json,
            response_headers: data.response_headers,
            date: new Date().toISOString()
        };

        history.unshift(record);

        if (history.length > 100) {
            history = history.slice(0, 100);
        }

        saveHistory();
        renderHistory();
    }


    function renderHistory() {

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

        historyList.innerHTML = history.map(item => `
            <div class="history-item">
                <div class="history-main">
                    <strong>${escapeHTML(item.method)} · ${escapeHTML(item.url)}</strong>
                    <span>${escapeHTML(formatDate(item.date))}</span>
                </div>

                <div class="history-details">
                    <span>HTTP ${escapeHTML(item.status_code)}</span>
                    <span>${escapeHTML(item.response_time_ms)} ms</span>
                    <span class="${item.testing_status === "Passed" ? "passed" : "failed"}">
                        ${escapeHTML(item.testing_status)}
                    </span>
                </div>

                <button
                    class="secondary-button history-view-button"
                    data-history-id="${item.id}"
                    type="button"
                >
                    View Result
                </button>
            </div>
        `).join("");

        historyList.querySelectorAll("[data-history-id]").forEach(button => {
            button.addEventListener("click", () => {
                const item = history.find(
                    record => record.id === Number(button.dataset.historyId)
                );

                if (!item) return;

                lastTestData = item;
                lastAiData = null;

                apiUrl.value = item.url || "";
                method.value = item.method || "GET";

                displayTestResults(item);

                aiButton.disabled = false;
                pdfButton.disabled = false;
                jsonButton.disabled = false;

                aiAnalysis.innerHTML = `
                    <div class="ai-empty-state">
                        <div class="ai-empty-icon">
                            <i class="fa-solid fa-lightbulb"></i>
                        </div>
                        <h3>Ready for intelligent analysis</h3>
                        <p>Generate AI analysis for this selected test.</p>
                    </div>
                `;

                showPage("testing");
            });
        });
    }


    clearHistoryButton.addEventListener("click", () => {

        if (!history.length) {
            alert("There is no history to clear.");
            return;
        }

        if (!confirm("Are you sure you want to clear all test history?")) {
            return;
        }

        history = [];
        saveHistory();
        renderHistory();
        updateDashboard();
    });


    /* =====================================
       DASHBOARD
    ===================================== */

    function updateDashboard() {

        const total = history.length;

        const passed = history.filter(
            item => item.testing_status === "Passed"
        ).length;

        const failed = total - passed;

        const issues = history.reduce((sum, item) => {
            return sum + Number(
                item.bug_detection?.issue_count || 0
            );
        }, 0);

        document.getElementById("totalTests").textContent = total;
        document.getElementById("passedTests").textContent = passed;
        document.getElementById("failedTests").textContent = failed;
        document.getElementById("totalIssues").textContent = issues;

        document.getElementById("chartPassed").textContent = passed;
        document.getElementById("chartFailed").textContent = failed;

        const rate = total
            ? Math.round((passed / total) * 100)
            : 0;

        document.getElementById("successRate").textContent = `${rate}%`;

        document.getElementById("successDonut").style.background =
            `conic-gradient(#39bd91 ${rate}%, #f16c79 ${rate}% 100%)`;

        const responseTimes = history
            .map(item => Number(item.response_time_ms))
            .filter(value => Number.isFinite(value) && value >= 0);

        const average = responseTimes.length
            ? responseTimes.reduce((sum, value) => sum + value, 0) /
              responseTimes.length
            : 0;

        document.getElementById("averageResponseTime").textContent =
            `${average.toFixed(2)} ms`;

        renderDashboardRecent();
        renderResponseChart();
    }


    function renderDashboardRecent() {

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

        dashboardRecent.innerHTML = history.slice(0, 5).map(item => `
            <div class="recent-item">
                <div>
                    <strong>${escapeHTML(item.method)} · ${escapeHTML(item.url)}</strong>
                    <span>${escapeHTML(formatDate(item.date))}</span>
                </div>

                <span class="${item.testing_status === "Passed" ? "passed" : "failed"}">
                    ${escapeHTML(item.testing_status)}
                </span>
            </div>
        `).join("");
    }


    function renderResponseChart() {

        const chart = document.getElementById("responseChart");

        if (!history.length) {
            chart.innerHTML = `
                <div class="empty-chart">
                    Run API tests to see response-time analytics.
                </div>
            `;

            return;
        }

        const records = history.slice(0, 8).reverse();

        const maximum = Math.max(
            ...records.map(item => Number(item.response_time_ms) || 0),
            1
        );

        chart.innerHTML = `
            <div class="response-bars">
                ${records.map(item => {
                    const value = Number(item.response_time_ms) || 0;
                    const height = Math.max((value / maximum) * 100, 5);

                    return `
                        <div class="response-bar-column">
                            <div class="response-bar-value">${value.toFixed(0)} ms</div>
                            <div
                                class="response-bar"
                                style="height:${height}%"
                                title="${value.toFixed(2)} ms"
                            ></div>
                            <span>${escapeHTML(item.method)}</span>
                        </div>
                    `;
                }).join("")}
            </div>
        `;
    }


    /* =====================================
       REPORT DOWNLOADS
    ===================================== */

    pdfButton.addEventListener("click", () => {
        downloadReport("pdf");
    });

    jsonButton.addEventListener("click", () => {
        downloadReport("json");
    });


    async function downloadReport(format) {

        if (!lastTestData) {
            alert("Please execute an API test first.");
            return;
        }

        const button = format === "pdf" ? pdfButton : jsonButton;
        const originalText = button.innerHTML;

        button.disabled = true;
        button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Preparing...';

        try {
            const payload = {
                ...lastTestData,
                ai_analysis: lastAiData
            };

            const response = await fetch(
                `/download-report/${format}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(payload)
                }
            );

            if (!response.ok) {
                const errorData = await readResponse(response);

                throw new Error(
                    errorData.error || "Report download failed."
                );
            }

            const blob = await response.blob();
            const objectURL = URL.createObjectURL(blob);

            const link = document.createElement("a");
            link.href = objectURL;
            link.download = format === "pdf"
                ? "AI_API_Bug_Hunter_Report.pdf"
                : "AI_API_Bug_Hunter_Report.json";

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(objectURL);

            showMessage(
                reportMessage,
                `${format.toUpperCase()} report downloaded successfully.`,
                "success"
            );

        } catch (error) {
            console.error("Report download error:", error);
            alert(error.message);

        } finally {
            button.disabled = false;
            button.innerHTML = originalText;
        }
    }


    /* =====================================
       SETTINGS
    ===================================== */

    const savedSettings = getSettings();

    if (savedSettings.latencyThreshold) {
        latencyThreshold.value = savedSettings.latencyThreshold;
    }


    saveSettingsButton.addEventListener("click", () => {

        const value = Number(latencyThreshold.value);

        if (
            !Number.isInteger(value) ||
            value < 100 ||
            value > 60000
        ) {
            showMessage(
                settingsMessage,
                "Enter a threshold between 100 and 60000 milliseconds.",
                "error"
            );

            return;
        }

        localStorage.setItem(
            SETTINGS_KEY,
            JSON.stringify({
                latencyThreshold: value
            })
        );

        showMessage(
            settingsMessage,
            "Settings saved successfully.",
            "success"
        );
    });


    /* =====================================
       INITIALIZATION
    ===================================== */

    renderHistory();
    updateDashboard();

});
