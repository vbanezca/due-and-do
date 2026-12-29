import {
    deleteScenario,
    getCourseScenarios,
    getState,
    loadDemoData,
    saveScenario,
} from "../store/appStore";
import type {
    Evaluation,
    Course,
    FeasibilityStatus,
    SimulationResult,
} from "../types/models";
import {
    buildBestCaseScores,
    buildRealisticScores,
    compareScenarios,
    rankEvaluationSensitivity,
    simulateCourseGrade,
    setHypotheticalScore,
    clearHypotheticalScore,
    resetHypotheticalScores,
    sanitizeHypotheticalScores,
    clampScore,
} from "../engine/simulator";
import { resolveCourseColor } from "../constants/courseColors";
import {
    renderGradeGaugeSvg,
    updateGradeGaugeSvg,
} from "./charts/gradeGaugeSvg";
import { escapeHtml } from "./escapeHtml";
type SimulatorMode = "course" | "semester";

let activeMode: SimulatorMode = "course";
let selectedCourseId = "";
const scoresByCourse: Record<string, Record<string, number>> = {};
const targetByCourse: Record<string, number> = {};
let semesterOverrides: Record<string, number> = {};

export function selectSimulatorCourse(courseId: string): void {
    selectedCourseId = courseId;
    activeMode = "course";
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

function formatDelta(delta: number | null): string {
    if (delta === null) return "--";
    const rounded = Math.round(delta * 10) / 10;
    if (rounded === 0) return "0%";
    const text = Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
    return rounded > 0 ? `+${text}%` : `${text}%`;
}

function renderFeasibilityPill(status: FeasibilityStatus): string {
    const map: Record<FeasibilityStatus, { label: string; glass: string }> = {
        guaranteed: { label: "Guaranteed", glass: "glass-sage" },
        achievable: { label: "Achievable", glass: "glass-blue" },
        stretch: { label: "Stretch", glass: "glass-amber" },
        impossible: { label: "Impossible", glass: "glass-pink" },
    };
    const item = map[status];
    return `<span class="glass-pane glass-pill ${item.glass}">${item.label}</span>`;
}

function renderComparisonRowsHtml(
    courseEvals: Evaluation[],
    targetGrade: number,
    currentScores: Record<string, number>,
): string {
    const currentResult = simulateCourseGrade(
        courseEvals,
        targetGrade,
        currentScores,
    );
    const realisticCmp = compareScenarios(
        courseEvals,
        targetGrade,
        currentScores,
        buildRealisticScores(courseEvals),
    );
    const bestCmp = compareScenarios(
        courseEvals,
        targetGrade,
        currentScores,
        buildBestCaseScores(courseEvals),
    );

    const rows = [
        {
            name: "Current (What-If)",
            result: currentResult,
            deltaText: "Baseline",
            preset: "",
        },
        {
            name: "Realistic",
            result: realisticCmp.next,
            deltaText: formatDelta(realisticCmp.projectedDelta),
            preset: "realistic",
        },
        {
            name: "Best Case",
            result: bestCmp.next,
            deltaText: formatDelta(bestCmp.projectedDelta),
            preset: "best",
        },
    ];

    return rows
        .map((row) => {
            const reqText =
                row.result.remainingWeight === 0
                    ? "Done"
                    : formatPct(row.result.requiredRemainingScore);
            const actionHtml = row.preset
                ? `<button type="button" class="bronze-btn bronze-btn--ivory bronze-btn--compact" data-apply-preset="${row.preset}">Apply</button>`
                : `<span class="meta-text">--</span>`;

            return `
                <tr>
                    <td><strong>${row.name}</strong></td>
                    <td class="lining-nums">${formatPct(row.result.projectedGrade)}</td>
                    <td class="lining-nums">${row.deltaText}</td>
                    <td class="lining-nums">${reqText}</td>
                    <td>${renderFeasibilityPill(row.result.feasibility)}</td>
                    <td>${actionHtml}</td>
                </tr>
            `;
        })
        .join("");
}

function renderModeTabsHtml(): string {
    return `
        <div class="sim-mode-tabs" role="tablist" aria-label="Simulator mode">
            <button
                type="button"
                role="tab"
                aria-selected="${activeMode === "course"}"
                class="tasks-tab ${activeMode === "course" ? "is-active" : ""}"
                data-sim-mode="course"
            >
                Single Course
            </button>
            <button
                type="button"
                role="tab"
                aria-selected="${activeMode === "semester"}"
                class="tasks-tab ${activeMode === "semester" ? "is-active" : ""}"
                data-sim-mode="semester"
            >
                Semester Projection
            </button>
        </div>
    `;
}

function wireModeTabs(container: HTMLElement): void {
    container
        .querySelectorAll<HTMLButtonElement>("[data-sim-mode]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const mode = btn.dataset.simMode as SimulatorMode | undefined;
                if (!mode || mode === activeMode) return;
                activeMode = mode;
                renderSimulator(container);
            });
        });
}

function getCourseBaselineGrade(
    course: Course,
    allEvals: Evaluation[],
): number {
    const courseEvals = allEvals.filter((ev) => ev.courseId === course.id);
    const sim = simulateCourseGrade(
        courseEvals,
        course.targetGrade,
        scoresByCourse[course.id] ?? {},
    );
    return sim.projectedGrade ?? course.targetGrade;
}

function renderSemesterMode(
    container: HTMLElement,
    courses: Course[],
    allEvals: Evaluation[],
): void {
    const baselines: Record<string, number> = {};
    for (const c of courses) {
        baselines[c.id] = getCourseBaselineGrade(c, allEvals);
    }

    const getGrade = (courseId: string): number =>
        semesterOverrides[courseId] ?? baselines[courseId];

    const getSummary = () => {
        let sum = 0;
        let onTarget = 0;
        for (const c of courses) {
            const grade = getGrade(c.id);
            sum += grade;
            if (grade >= c.targetGrade) onTarget += 1;
        }
        return {
            average: sum / courses.length,
            onTarget,
        };
    };

    const summary = getSummary();
    const hasOverrides = Object.keys(semesterOverrides).length > 0;

    const courseRowsHtml = courses
        .map((c) => {
            const grade = getGrade(c.id);
            const isOnTarget = grade >= c.targetGrade;
            const color = resolveCourseColor(c.color);

            return `
                <div class="sim-slider-row sim-semester-row">
                    <div class="sim-slider-row__head">
                        <div class="sim-semester-row__title">
                            <span
                                class="glass-pane glass-pill"
                                data-course-color="${color}"
                            >
                                ${escapeHtml(c.code)}
                            </span>
                            <strong>${escapeHtml(c.name)}</strong>
                        </div>
                        <div class="sim-semester-row__meta">
                            <span class="meta-text lining-nums">
                                Target: ${c.targetGrade}%
                            </span>
                            <span
                                class="glass-pane glass-pill ${isOnTarget ? "glass-sage" : "glass-pink"}"
                                data-sem-status="${c.id}"
                            >
                                ${isOnTarget ? "On Target" : "Below Target"}
                            </span>
                        </div>
                    </div>
                    <div class="sim-slider-row__controls">
                        <input
                            type="range"
                            min="0"
                            max="100"
                            step="0.5"
                            value="${grade}"
                            data-sem-slider="${c.id}"
                            aria-label="${escapeHtml(c.code)} projected final grade"
                        />
                        <span
                            class="sim-slider-row__value lining-nums"
                            data-sem-value="${c.id}"
                        >
                            ${formatPct(grade)}
                        </span>
                    </div>
                </div>
            `;
        })
        .join("");

    container.innerHTML = `
        <div class="sim-view">
            ${renderModeTabsHtml()}

            <section class="bronze-frame">
                <div class="parchment-panel sim-panel">
                    <div class="sim-section-head">
                        <h2 class="heading-panel">Semester Projection</h2>
                        <button
                            type="button"
                            id="sim-semester-reset"
                            class="bronze-btn bronze-btn--ivory bronze-btn--compact"
                            ${hasOverrides ? "" : "disabled"}
                        >
                            Reset Semester Sliders
                        </button>
                    </div>

                    <div class="sim-semester-summary lining-nums">
                        <div class="sim-semester-stat">
                            <span class="meta-text">Projected Semester Average</span>
                            <strong class="sim-semester-stat__value" id="sim-semester-avg">
                                ${formatPct(summary.average)}
                            </strong>
                        </div>
                        <div class="sim-semester-stat">
                            <span class="meta-text">Courses Meeting Target</span>
                            <strong class="sim-semester-stat__value" id="sim-semester-on-target">
                                ${summary.onTarget} / ${courses.length} on target
                            </strong>
                        </div>
                    </div>
                </div>
            </section>

            <section class="bronze-frame">
                <div class="parchment-panel sim-panel">
                    <h3 class="heading-panel">Course Projections</h3>
                    <div class="sim-sliders-list">
                        ${courseRowsHtml}
                    </div>
                </div>
            </section>
        </div>
    `;

    wireModeTabs(container);

    const avgEl = container.querySelector<HTMLElement>("#sim-semester-avg");
    const onTargetEl = container.querySelector<HTMLElement>(
        "#sim-semester-on-target",
    );
    const resetBtn = container.querySelector<HTMLButtonElement>(
        "#sim-semester-reset",
    );

    container
        .querySelectorAll<HTMLInputElement>("[data-sem-slider]")
        .forEach((slider) => {
            slider.addEventListener("input", () => {
                const courseId = slider.dataset.semSlider;
                if (!courseId) return;

                const value = clampScore(Number(slider.value));
                semesterOverrides[courseId] = value;

                const valueEl = container.querySelector<HTMLElement>(
                    `[data-sem-value="${courseId}"]`,
                );
                if (valueEl) valueEl.textContent = formatPct(value);

                const course = courses.find((c) => c.id === courseId);
                const statusEl = container.querySelector<HTMLElement>(
                    `[data-sem-status="${courseId}"]`,
                );
                if (course && statusEl) {
                    const ok = value >= course.targetGrade;
                    statusEl.textContent = ok ? "On Target" : "Below Target";
                    statusEl.classList.toggle("glass-sage", ok);
                    statusEl.classList.toggle("glass-pink", !ok);
                }

                const next = getSummary();
                if (avgEl) avgEl.textContent = formatPct(next.average);
                if (onTargetEl) {
                    onTargetEl.textContent = `${next.onTarget} / ${courses.length} on target`;
                }
                if (resetBtn) resetBtn.disabled = false;
            });
        });

    resetBtn?.addEventListener("click", () => {
        semesterOverrides = {};
        renderSimulator(container);
    });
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

    if (activeMode === "semester") {
        renderSemesterMode(container, state.courses, state.evaluations);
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

    const savedScenarios = getCourseScenarios(course.id);
    const savedScenariosHtml =
        savedScenarios.length === 0
            ? `<li class="meta-text">No saved snapshots for this course yet.</li>`
            : savedScenarios
                  .map((scenario) => {
                      const cleanScores = sanitizeHypotheticalScores(
                          courseEvals,
                          scenario.hypotheticalScores,
                      );
                      const snapResult = simulateCourseGrade(
                          courseEvals,
                          targetGrade,
                          cleanScores,
                      );

                      return `
                            <li class="sim-snapshot-item">
                                <div class="sim-snapshot-item__info">
                                    <strong>${escapeHtml(scenario.name)}</strong>
                                    <span class="meta-text lining-nums">
                                        Projected: ${formatPct(snapResult.projectedGrade)}
                                    </span>
                                    ${renderFeasibilityPill(snapResult.feasibility)}
                                </div>
                                <div class="sim-snapshot-item__actions">
                                    <button
                                        type="button"
                                        class="bronze-btn bronze-btn--ivory bronze-btn--compact"
                                        data-apply-scenario="${scenario.id}"
                                    >
                                        Apply
                                    </button>
                                    <button
                                        type="button"
                                        class="bronze-btn bronze-btn--ivory bronze-btn--compact"
                                        data-delete-scenario="${scenario.id}"
                                    >
                                        Delete
                                    </button>
                                </div>
                            </li>
                        `;
                  })
                  .join("");

    container.innerHTML = `
        <div class="sim-view">
            ${renderModeTabsHtml()}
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

            <section class="bronze-frame">
                <div class="parchment-panel sim-panel">
                    <h3 class="heading-panel">Scenario Comparison</h3>
                    <div class="sim-table-wrap">
                        <table class="sim-compare-table">
                            <thead>
                                <tr>
                                    <th>Scenario</th>
                                    <th>Projected</th>
                                    <th>vs. Current</th>
                                    <th>Req. Remaining</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody id="sim-compare-body">
                                ${renderComparisonRowsHtml(courseEvals, targetGrade, scores)}
                            </tbody>
                        </table>
                    </div>

                    <h3 class="heading-panel">Saved Snapshots</h3>
                    <form id="sim-save-scenario-form" class="sim-snapshot-form">
                        <input
                            type="text"
                            id="sim-scenario-name"
                            class="input"
                            placeholder="e.g. Ace Final Exam"
                            required
                        />
                        <button
                            type="submit"
                            class="bronze-btn bronze-btn--amber bronze-btn--compact"
                        >
                            Save Snapshot
                        </button>
                    </form>
                    <ul class="sim-snapshots-list">
                        ${savedScenariosHtml}
                    </ul>
                </div>
            </section>
        </div>
    `;
    wireModeTabs(container);
    const gaugeEl =
        container.querySelector<SVGSVGElement>("[data-grade-gauge]");
    const solverTextEl =
        container.querySelector<HTMLElement>("#sim-solver-text");
    const statsEl = container.querySelector<HTMLElement>("#sim-stats");
    const compareBodyEl =
        container.querySelector<HTMLTableSectionElement>("#sim-compare-body");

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
        if (compareBodyEl) {
            compareBodyEl.innerHTML = renderComparisonRowsHtml(
                courseEvals,
                currentTarget,
                currentScores,
            );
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

    // use delegation on tbody so preset Apply buttons stay live after slider updates
    compareBodyEl?.addEventListener("click", (event) => {
        const target = event.target as HTMLElement;
        const btn = target.closest<HTMLButtonElement>("[data-apply-preset]");
        if (!btn) return;

        const preset = btn.dataset.applyPreset;
        if (preset === "realistic") {
            scoresByCourse[course.id] = buildRealisticScores(courseEvals);
            renderSimulator(container);
        } else if (preset === "best") {
            scoresByCourse[course.id] = buildBestCaseScores(courseEvals);
            renderSimulator(container);
        }
    });

    const saveForm = container.querySelector<HTMLFormElement>(
        "#sim-save-scenario-form",
    );
    const nameInput =
        container.querySelector<HTMLInputElement>("#sim-scenario-name");
    saveForm?.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!nameInput) return;

        const saved = saveScenario(
            course.id,
            nameInput.value,
            scoresByCourse[course.id] ?? {},
        );
        if (saved) {
            nameInput.value = "";
        }
    });

    container
        .querySelectorAll<HTMLButtonElement>("[data-apply-scenario]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = btn.dataset.applyScenario;
                const found = savedScenarios.find((s) => s.id === id);
                if (!found) return;

                scoresByCourse[course.id] = sanitizeHypotheticalScores(
                    courseEvals,
                    found.hypotheticalScores,
                );
                renderSimulator(container);
            });
        });

    container
        .querySelectorAll<HTMLButtonElement>("[data-delete-scenario]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = btn.dataset.deleteScenario;
                if (!id) return;
                deleteScenario(id);
            });
        });
}
