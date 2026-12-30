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
                    <p>
                        Identifying potential causes and preparing
                        recommendations...
                    </p>
                </div>
            `;
        }

        try {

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

            const result =
                data.ai_analysis ||
                data.analysis_result ||
                data;

            if (result.success === false) {
                throw new Error(
                    result.error ||
                    "Gemini analysis failed."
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

            // Save complete AI analysis in application state
            lastAiAnalysis = analysisText;

            lastTestData.ai_analysis = {
                success: true,
                analysis: analysisText,
                model: result.model || "Gemini"
            };

            // Display AI analysis
            displayAnalysis(lastAiAnalysis);

            // Save AI analysis in test history
            const historyRecord = history.find(
                item => item.id === lastTestData.id
            );

            if (historyRecord) {

                historyRecord.ai_analysis =
                    lastTestData.ai_analysis;

                persistHistory();

            }

            showMessage(
                reportMessage,
                "AI analysis generated successfully."
            );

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
