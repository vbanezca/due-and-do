import { getState, loadDemoData } from "../store/appStore";
import {
    buildHeatmapMatrix,
    buildHoursVsGradePoints,
    buildHourlyProductivity,
    buildWeeklyCourseBreakdown,
    calculateEstimationAccuracy,
    calculateInterruptionStats,
    calculateStudyStreaks,
    filterSessionsByTimeframe,
    findPeakFocusWindow,
    toLocalDateKey,
    type TimeframeKey,
} from "../engine/telemetry";
import {
    buildCourseSummaryCsv,
    buildFocusSessionsCsv,
    downloadCsvFile,
} from "../store/csvExport";
import { renderHeatmapSvg } from "./charts/heatmapSvg";
import { renderWeeklyBarChartSvg } from "./charts/barChartSvg";
import { renderScatterPlotSvg } from "./charts/scatterPlotSvg";
import { renderRadialClockSvg } from "./charts/radialClockSvg";
import { escapeHtml } from "./escapeHtml";
import { setView } from "./router";

let activeTimeframe: TimeframeKey = "30d";

function formatHoursMinutes(totalMinutes: number): string {
    if (totalMinutes <= 0) return "0m";
    const hours = Math.floor(totalMinutes / 60);
    const mins = Math.round(totalMinutes % 60);
    if (hours === 0) return `${mins}m`;
    if (mins === 0) return `${hours}h`;
    return `${hours}h ${mins}m`;
}

export function renderAnalytics(container: HTMLElement): void {
    const state = getState();

    if (state.courses.length === 0) {
        container.innerHTML = `
            <section class="bronze-frame">
                <div class="parchment-panel analytics-panel">
                    <h2 class="heading-panel">Study Analytics</h2>
                    <p class="meta-text">Add a course or load the demo semester to explore your focus telemetry and charts.</p>
                    <button type="button" id="analytics-load-demo" class="bronze-btn bronze-btn--amber">
                        Load Demo Semester
                    </button>
                </div>
            </section>
        `;
        container
            .querySelector("#analytics-load-demo")
            ?.addEventListener("click", () => loadDemoData());
        return;
    }

    const scopedSessions = filterSessionsByTimeframe(
        state.sessions,
        activeTimeframe,
    );
    const totalMinutes = scopedSessions.reduce(
        (sum, s) => sum + s.actualMinutes,
        0,
    );
    const streaks = calculateStudyStreaks(state.sessions);
    const interruptions = calculateInterruptionStats(scopedSessions);
    const estimation = calculateEstimationAccuracy(state.tasks, state.courses);

    const heatmapMatrix = buildHeatmapMatrix(state.sessions, 16);
    const weeklyBars = buildWeeklyCourseBreakdown(
        state.sessions,
        state.courses,
        8,
    );
    const scatterPoints = buildHoursVsGradePoints(
        state.courses,
        state.evaluations,
        scopedSessions,
    );
    const hourlyBuckets = buildHourlyProductivity(scopedSessions);

    const estLabel =
        estimation.overallBiasPercent === null
            ? "--"
            : estimation.overallBiasPercent > 0
              ? `+${estimation.overallBiasPercent}%`
              : `${estimation.overallBiasPercent}%`;

    const timeframeTabs: Array<{ key: TimeframeKey; label: string }> = [
        { key: "7d", label: "7 Days" },
        { key: "30d", label: "30 Days" },
        { key: "term", label: "Full Term" },
    ];

    const peakWindow = findPeakFocusWindow(hourlyBuckets, 2);

    const calibrationItemsHtml = estimation.byCourse
        .filter((c) => c.sampleCount > 0)
        .map((c) => {
            const absBias = Math.abs(c.biasPercent);
            let pillClass = "calib-pill--good";
            let note = "Well calibrated";
            if (c.biasPercent > 10) {
                pillClass = "calib-pill--under";
                note = `Tasks take ~${absBias}% longer than estimated`;
            } else if (c.biasPercent < -10) {
                pillClass = "calib-pill--over";
                note = `Finished ~${absBias}% faster than estimated`;
            }

            return `
                <li class="insight-calib-row">
                    <span><strong>${escapeHtml(c.code)}</strong>: ${note}</span>
                    <span class="calib-pill ${pillClass} lining-nums">
                        ${c.biasPercent > 0 ? `+${c.biasPercent}%` : `${c.biasPercent}%`}
                    </span>
                </li>
            `;
        })
        .join("");

    const insightsHtml =
        scopedSessions.length === 0
            ? `
            <div class="insight-empty">
                <p class="meta-text">Complete a Focus session to unlock peak hour detection and estimation calibration tips.</p>
                <button type="button" id="analytics-go-focus" class="bronze-btn bronze-btn--amber bronze-btn--compact">
                    Open Focus Timer
                </button>
            </div>
        `
            : `
            <div class="insights-grid">
                <div class="insight-card">
                    <h4 class="insight-card__title">Peak Focus Window</h4>
                    <p class="meta-text">
                        ${
                            peakWindow
                                ? `Your strongest 2-hour block is <strong class="lining-nums">${escapeHtml(peakWindow)}</strong>. Schedule your hardest problem sets there.`
                                : "Log a couple more sessions to detect your peak window."
                        }
                    </p>
                </div>

                <div class="insight-card">
                    <h4 class="insight-card__title">Focus Quality</h4>
                    <p class="meta-text lining-nums">
                        <strong>${interruptions.cleanSessionRate}%</strong> of sessions had zero interruptions (${interruptions.avgPerSession} avg per session).
                    </p>
                </div>

                <div class="insight-card insight-card--wide">
                    <h4 class="insight-card__title">Estimation Calibration</h4>
                    ${
                        calibrationItemsHtml
                            ? `<ul class="insight-calib-list">${calibrationItemsHtml}</ul>`
                            : `<p class="meta-text">Log time on tasks with estimates to calibrate your planning accuracy.</p>`
                    }
                </div>
            </div>
        `;

    container.innerHTML = `
        <div class="analytics-view">
            <section class="bronze-frame">
                <div class="parchment-panel analytics-panel">
                    <header class="analytics-header">
                        <div class="analytics-header__title">
                            <h2 class="heading-panel">Study Analytics</h2>
                            <p class="meta-text">Focus patterns, course effort, and time calibration.</p>
                        </div>
                        <div class="analytics-header__actions">
                            <div class="analytics-export-group">
                                <button
                                    type="button"
                                    id="export-sessions-csv"
                                    class="bronze-btn bronze-btn--ivory bronze-btn--compact"
                                >
                                    Export Sessions CSV
                                </button>
                                <button
                                    type="button"
                                    id="export-summary-csv"
                                    class="bronze-btn bronze-btn--ivory bronze-btn--compact"
                                >
                                    Export Summary CSV
                                </button>
                            </div>
                            <div class="tasks-tabs" role="group" aria-label="Timeframe filter">
                                ${timeframeTabs
                                    .map(
                                        (tab) => `
                                    <button
                                        type="button"
                                        class="tasks-tab ${activeTimeframe === tab.key ? "is-active" : ""}"
                                        data-analytics-timeframe="${tab.key}"
                                    >
                                        ${tab.label}
                                    </button>
                                `,
                                    )
                                    .join("")}
                            </div>
                        </div>
                    </header>

                    <div class="analytics-kpi-grid lining-nums">
                        <div class="analytics-kpi-card">
                            <span class="meta-text">Total Focus Time</span>
                            <strong class="analytics-kpi-card__value">${formatHoursMinutes(totalMinutes)}</strong>
                        </div>
                        <div class="analytics-kpi-card">
                            <span class="meta-text">Active Streak</span>
                            <strong class="analytics-kpi-card__value">${streaks.currentStreak}d</strong>
                            <span class="meta-text">Best: ${streaks.longestStreak}d</span>
                        </div>
                        <div class="analytics-kpi-card">
                            <span class="meta-text">Focus Sessions</span>
                            <strong class="analytics-kpi-card__value">${scopedSessions.length}</strong>
                            <span class="meta-text">${interruptions.cleanSessionRate}% clean</span>
                        </div>
                        <div class="analytics-kpi-card">
                            <span class="meta-text">Estimate Bias</span>
                            <strong class="analytics-kpi-card__value">${estLabel}</strong>
                            <span class="meta-text">${estimation.sampleCount} logged tasks</span>
                        </div>
                    </div>
                </div>
            </section>

            <section class="analytics-charts-grid">
                <article class="bronze-frame analytics-chart-card analytics-chart-card--wide">
                    <div class="parchment-panel analytics-panel">
                        <h3 class="heading-panel">16-Week Focus Heatmap</h3>
                        <p class="meta-text">Daily focus minutes across the last 16 weeks.</p>
                        <div class="analytics-svg-wrap">
                            ${renderHeatmapSvg(heatmapMatrix)}
                        </div>
                    </div>
                </article>

                <article class="bronze-frame analytics-chart-card">
                    <div class="parchment-panel analytics-panel">
                        <h3 class="heading-panel">Weekly Study Hours</h3>
                        <p class="meta-text">Stacked weekly hours by course against your 6h goal.</p>
                        <div class="analytics-svg-wrap">
                            ${renderWeeklyBarChartSvg(weeklyBars, 6)}
                        </div>
                    </div>
                </article>

                <article class="bronze-frame analytics-chart-card">
                    <div class="parchment-panel analytics-panel">
                        <h3 class="heading-panel">Hours vs. Current Grade</h3>
                        <p class="meta-text">Compare study time invested against your weighted standing.</p>
                        <div class="analytics-svg-wrap">
                            ${renderScatterPlotSvg(scatterPoints)}
                        </div>
                    </div>
                </article>

                <article class="bronze-frame analytics-chart-card">
                    <div class="parchment-panel analytics-panel">
                        <h3 class="heading-panel">24-Hour Peak Clock</h3>
                        <p class="meta-text">Focus volume by hour of day with outer interruption markers.</p>
                        <div class="analytics-svg-wrap analytics-svg-wrap--clock">
                            ${renderRadialClockSvg(hourlyBuckets)}
                        </div>
                    </div>
                </article>
            </section>

            <section class="bronze-frame">
                <div class="parchment-panel analytics-panel">
                    <h3 class="heading-panel">Actionable Study Insights</h3>
                    ${insightsHtml}
                </div>
            </section>

            <div class="analytics-tooltip" id="analytics-tooltip" role="tooltip" hidden></div>
        </div>
    `;

    container
        .querySelectorAll<HTMLButtonElement>("[data-analytics-timeframe]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const next = btn.dataset.analyticsTimeframe as
                    | TimeframeKey
                    | undefined;
                if (!next || next === activeTimeframe) return;
                activeTimeframe = next;
                renderAnalytics(container);
            });
        });

    // delegated tooltip for all svg [data-tip] elements
    const tooltipEl =
        container.querySelector<HTMLElement>("#analytics-tooltip");
    const viewEl = container.querySelector<HTMLElement>(".analytics-view");

    const showTip = (text: string, clientX: number, clientY: number): void => {
        if (!tooltipEl) return;
        tooltipEl.textContent = text;
        tooltipEl.hidden = false;
        tooltipEl.style.left = `${clientX + 12}px`;
        tooltipEl.style.top = `${clientY - 28}px`;
    };

    const hideTip = (): void => {
        if (tooltipEl) tooltipEl.hidden = true;
    };

    viewEl?.addEventListener("mousemove", (event) => {
        const target = event.target as Element | null;
        const tipTarget = target?.closest("[data-tip]");
        const text = tipTarget?.getAttribute("data-tip");
        if (!text) {
            hideTip();
            return;
        }
        showTip(text, event.clientX, event.clientY);
    });

    viewEl?.addEventListener("mouseleave", hideTip);

    viewEl?.addEventListener("focusin", (event) => {
        const target = event.target as Element | null;
        const tipTarget = target?.closest("[data-tip]");
        const text = tipTarget?.getAttribute("data-tip");
        if (!text || !tipTarget) return;
        const rect = tipTarget.getBoundingClientRect();
        showTip(text, rect.left, rect.top);
    });

    viewEl?.addEventListener("focusout", hideTip);
    container
        .querySelector("#export-sessions-csv")
        ?.addEventListener("click", () => {
            const today = toLocalDateKey(Date.now());
            const csv = buildFocusSessionsCsv(
                scopedSessions,
                state.courses,
                state.tasks,
            );
            downloadCsvFile(`due-and-do-sessions-${today}.csv`, csv);
        });

    container
        .querySelector("#export-summary-csv")
        ?.addEventListener("click", () => {
            const today = toLocalDateKey(Date.now());
            const csv = buildCourseSummaryCsv(
                state.courses,
                state.evaluations,
                state.tasks,
                scopedSessions,
            );
            downloadCsvFile(`due-and-do-summary-${today}.csv`, csv);
        });

    container
        .querySelector("#analytics-go-focus")
        ?.addEventListener("click", () => setView("focus"));
}
