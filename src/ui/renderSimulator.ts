import { getState } from "../store/appStore";
import type { SimulationResult } from "../types/models";
import {
    rankEvaluationSensitivity,
    simulateCourseGrade,
    setHypotheticalScore,
    clearHypotheticalScore,
    resetHypotheticalScores,
    sanitizeHypotheticalScores,
    clampScore,
} from "../engine/simulator";
import {
    renderGradeGaugeSvg,
    updateGradeGaugeSvg,
} from "./charts/gradeGaugeSvg";
import { escapeHtml } from "./escapeHtml";

let selectedCourseId = "";
const scoresByCourse: Record<string, Record<string, number>> = {};
const targetByCourse: Record<string, number> = {};

export function selectSimulatorCourse(courseId: string): void {
    selectedCourseId = courseId;
}

function formatPct(value: number | null): string {
    if (value === null) return "--";
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

function getSolverSummary(result: SimulationResult): string {
    if (result.remainingWeight === 0) {
        return result.feasibility === "guaranteed"
            ? `Target reached with ${formatPct(result.projectedGrade)} across all graded and simulated work.`
            : `All 100% is accounted for at ${formatPct(result.projectedGrade)}, below your ${formatPct(result.targetGrade)} target.`;
    }

    if (result.feasibility === "guaranteed") {
        return `Target secured even if the remaining ${result.remainingWeight}% scores 0%.`;
    }

    if (result.feasibility === "impossible") {
        return `Needs ${formatPct(result.requiredRemainingScore)} across the remaining ${result.remainingWeight}% (max possible is ${formatPct(result.maxPossibleGrade)}).`;
    }

    return `Need an average of ${formatPct(result.requiredRemainingScore)} across the remaining ${result.remainingWeight}% to hit ${formatPct(result.targetGrade)}.`;
}

function renderStatsHtml(result: SimulationResult): string {
    return `
        <span>Graded: ${result.currentGradedWeight}%</span>
        <span>Simulated: ${result.simulatedWeight}%</span>
        <span>Remaining: ${result.remainingWeight}%</span>
        <span>Range: ${formatPct(result.minPossibleGrade)} to ${formatPct(result.maxPossibleGrade)}</span>
    `;
}

export function renderSimulator(container: HTMLElement): void {
    const state = getState();

    if (state.courses.length === 0) {
        container.innerHTML = `
            <section class="bronze-frame">
                <div class="parchment-panel sim-panel">
                    <h2 class="heading-panel">Grade Simulator</h2>
                    <p class="meta-text">Add a course first to run what-if grade simulations.</p>
                    <button type="button" id="sim-load-demo" class="bronze-btn bronze-btn--amber">
                        Load Demo Semester
                    </button>
                </div>
            </section>
        `;
        container
            .querySelector("#sim-load-demo")
            ?.addEventListener("click", () => loadDemoData());
        return;
    }

    if (!state.courses.some((c) => c.id === selectedCourseId)) {
        selectedCourseId = state.courses[0].id;
    }

    const course =
        state.courses.find((c) => c.id === selectedCourseId) ??
        state.courses[0];
    const courseEvals = state.evaluations.filter(
        (ev) => ev.courseId === course.id,
    );

    // drop scores for evaluations that were deleted or graded since last visit
    const scores = sanitizeHypotheticalScores(
        courseEvals,
        scoresByCourse[course.id] ?? {},
    );
    scoresByCourse[course.id] = scores;

    const hasSimulatedScores = Object.keys(scores).length > 0;
    const targetGrade = targetByCourse[course.id] ?? course.targetGrade;
    const result = simulateCourseGrade(courseEvals, targetGrade, scores);
    const rankedUngraded = rankEvaluationSensitivity(
        courseEvals,
        targetGrade,
        scores,
    );
    const gradedEvals = courseEvals.filter(
        (ev) => ev.status === "graded" && ev.score !== undefined,
    );

    const ungradedHtml =
        rankedUngraded.length === 0
            ? `<p class="meta-text">No ungraded evaluations left for this course.</p>`
            : rankedUngraded
                  .map((item) => {
                      const hasScore = scores[item.evaluationId] !== undefined;
                      const sliderVal = hasScore
                          ? scores[item.evaluationId]
                          : 80;
                      const labelText = hasScore ? `${sliderVal}%` : "Not set";

                      return `
                            <div class="sim-slider-row" data-eval-id="${item.evaluationId}">
                                <div class="sim-slider-row__head">
                                    <strong>${escapeHtml(item.title)}</strong>
                                    <span class="meta-text lining-nums">
                                        ${item.weight}% weight &middot; +${item.pointsPerTenPercent} pts per +10%
                                    </span>
                                </div>
                                <div class="sim-slider-row__controls">
                                    <input
                                        type="range"
                                        min="0"
                                        max="100"
                                        step="1"
                                        value="${sliderVal}"
                                        data-sim-slider="${item.evaluationId}"
                                        aria-label="${escapeHtml(item.title)} hypothetical score"
                                    />
                                    <span class="sim-slider-row__value lining-nums" data-sim-value="${item.evaluationId}">
                                        ${labelText}
                                    </span>
                                    <button
                                        type="button"
                                        class="bronze-btn bronze-btn--ivory bronze-btn--compact"
                                        data-sim-clear="${item.evaluationId}"
                                        ${hasScore ? "" : "disabled"}
                                    >
                                        Clear
                                    </button>
                                </div>
                            </div>
                        `;
                  })
                  .join("");

    const gradedHtml =
        gradedEvals.length === 0
            ? `<li class="meta-text">No graded evaluations yet.</li>`
            : gradedEvals
                  .map(
                      (ev) => `
                            <li class="sim-graded-item">
                                <span>${escapeHtml(ev.title)}</span>
                                <span class="meta-text lining-nums">
                                    ${ev.weight}% &middot; ${ev.score}%
                                </span>
                            </li>
                        `,
                  )
                  .join("");

    container.innerHTML = `
        <div class="sim-view">
            <section class="bronze-frame">
                <div class="parchment-panel sim-panel">
                    <header class="sim-header">
                        <h2 class="heading-panel">Grade Simulator</h2>
                        <div class="sim-controls">
                            <label class="eval-field">
                                <span>Course</span>
                                <select id="sim-course-select" class="input">
                                    ${state.courses
                                        .map(
                                            (c) => `
                                                <option value="${c.id}" ${c.id === course.id ? "selected" : ""}>
                                                    ${escapeHtml(c.code)} - ${escapeHtml(c.name)}
                                                </option>
                                            `,
                                        )
                                        .join("")}
                                </select>
                            </label>
                            <label class="eval-field">
                                <span>Target Grade (%)</span>
                                <input
                                    type="number"
                                    id="sim-target-input"
                                    class="input lining-nums"
                                    min="0"
                                    max="100"
                                    step="1"
                                    value="${targetGrade}"
                                />
                            </label>
                        </div>
                    </header>

                    <div class="sim-gauge-wrap">
                        ${renderGradeGaugeSvg(result)}
                        <p class="sim-solver-text" id="sim-solver-text">
                            ${getSolverSummary(result)}
                        </p>
                        <div class="sim-stats lining-nums" id="sim-stats">
                            ${renderStatsHtml(result)}
                        </div>
                    </div>
                </div>
            </section>

            <section class="bronze-frame">
                <div class="parchment-panel sim-panel">
                    <div class="sim-section-head">
                        <h3 class="heading-panel">What-If Evaluations</h3>
                        <button
                            type="button"
                            id="sim-reset-btn"
                            class="bronze-btn bronze-btn--ivory bronze-btn--compact"
                            ${hasSimulatedScores ? "" : "disabled"}
                        >
                            Reset Sliders
                        </button>
                    </div>
                    <div class="sim-sliders-list">
                        ${ungradedHtml}
                    </div>

                    <h3 class="heading-panel">Graded Evaluations</h3>
                    <ul class="sim-graded-list">
                        ${gradedHtml}
                    </ul>
                </div>
            </section>
        </div>
    `;

    const gaugeEl =
        container.querySelector<SVGSVGElement>("[data-grade-gauge]");
    const solverTextEl =
        container.querySelector<HTMLElement>("#sim-solver-text");
    const statsEl = container.querySelector<HTMLElement>("#sim-stats");

    const updateLiveSimulation = (): void => {
        const currentScores = scoresByCourse[course.id] ?? {};
        const currentTarget = targetByCourse[course.id] ?? course.targetGrade;
        const nextResult = simulateCourseGrade(
            courseEvals,
            currentTarget,
            currentScores,
        );

        if (gaugeEl) updateGradeGaugeSvg(gaugeEl, nextResult);
        if (solverTextEl) {
            solverTextEl.textContent = getSolverSummary(nextResult);
        }
        if (statsEl) {
            statsEl.innerHTML = renderStatsHtml(nextResult);
        }
    };

    const courseSelect =
        container.querySelector<HTMLSelectElement>("#sim-course-select");
    courseSelect?.addEventListener("change", () => {
        selectedCourseId = courseSelect.value;
        renderSimulator(container);
    });

    const targetInput =
        container.querySelector<HTMLInputElement>("#sim-target-input");
    targetInput?.addEventListener("input", () => {
        if (targetInput.value.trim() === "") return;
        const parsed = Number(targetInput.value);
        if (Number.isNaN(parsed)) return;

        targetByCourse[course.id] = clampScore(parsed);
        updateLiveSimulation();
    });

    const resetBtn =
        container.querySelector<HTMLButtonElement>("#sim-reset-btn");

    container
        .querySelectorAll<HTMLInputElement>("[data-sim-slider]")
        .forEach((slider) => {
            slider.addEventListener("input", () => {
                const evalId = slider.dataset.simSlider;
                if (!evalId) return;

                const value = clampScore(Number(slider.value));
                const currentScores = scoresByCourse[course.id] ?? {};
                scoresByCourse[course.id] = setHypotheticalScore(
                    currentScores,
                    evalId,
                    value,
                );

                const valueEl = container.querySelector<HTMLElement>(
                    `[data-sim-value="${evalId}"]`,
                );
                if (valueEl) valueEl.textContent = `${value}%`;

                const clearBtn = container.querySelector<HTMLButtonElement>(
                    `[data-sim-clear="${evalId}"]`,
                );
                if (clearBtn) clearBtn.disabled = false;
                if (resetBtn) resetBtn.disabled = false;

                updateLiveSimulation();
            });
        });
    resetBtn?.addEventListener("click", () => {
        scoresByCourse[course.id] = resetHypotheticalScores();
        renderSimulator(container);
    });

    container
        .querySelectorAll<HTMLButtonElement>("[data-sim-clear]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const evalId = btn.dataset.simClear;
                if (!evalId) return;

                const currentScores = scoresByCourse[course.id] ?? {};
                scoresByCourse[course.id] = clearHypotheticalScore(
                    currentScores,
                    evalId,
                );
                renderSimulator(container);
            });
        });
}
