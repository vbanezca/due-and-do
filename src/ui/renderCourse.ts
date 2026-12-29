import {
    addCourse,
    addEvaluation,
    deleteCourse,
    deleteEvaluation,
    getState,
    loadDemoData,
    updateEvaluationScore,
} from "../store/appStore";
import type { SimulationResult } from "../types/models";
import { calculateCourseStanding } from "../engine/gradeMath";
import { simulateCourseGrade } from "../engine/simulator";
import { COURSE_COLORS, resolveCourseColor } from "../constants/courseColors";
import { escapeHtml } from "./escapeHtml";
import { selectSimulatorCourse } from "./renderSimulator";
import { setView } from "./router";

function formatShortPct(value: number): string {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

function renderRiskBadgeHtml(evalCount: number, sim: SimulationResult): string {
    if (evalCount === 0) return "";

    let text = "";
    if (sim.remainingWeight === 0) {
        text =
            sim.feasibility === "guaranteed"
                ? "All graded - Target met"
                : "All graded - Below target";
    } else if (sim.feasibility === "guaranteed") {
        text = "Target Guaranteed";
    } else if (sim.feasibility === "impossible") {
        text = `Target Impossible (max ${formatShortPct(sim.maxPossibleGrade)})`;
    } else if (sim.requiredRemainingScore !== null) {
        text = `Need ${formatShortPct(sim.requiredRemainingScore)} avg on remaining ${sim.remainingWeight}%`;
    }

    return `
        <div class="course-risk-badge course-risk-badge--${sim.feasibility} lining-nums">
            ${text}
        </div>
    `;
}

export function renderCourses(container: HTMLElement): void {
    const state = getState();

    container.innerHTML = `
        <div class="courses-view">
            <section class="bronze-frame">
                <div class="parchment-panel course-card">
                    <h2 class="heading-panel">Add Course</h2>
                    <form id="add-course-form" class="course-form-grid">
                        <input
                            type="text"
                            id="course-code"
                            class="input"
                            placeholder="Course Code (e.g., MATH-201)"
                            required
                        />
                        <input
                            type="text"
                            id="course-name"
                            class="input"
                            placeholder="Course Name (e.g., Calculus II)"
                            required
                        />
                        <input
                            type="number"
                            id="course-target"
                            class="input"
                            placeholder="Target Grade (%)"
                            min="0"
                            max="100"
                            value="85"
                            required
                        />
                        <select id="course-color" class="input" aria-label="Course color">
                            ${COURSE_COLORS.map(
                                (c) =>
                                    `<option value="${c.id}">${c.label}</option>`,
                            ).join("")}
                        </select>
                        <button type="submit" class="bronze-btn bronze-btn--amber">
                            + Add Course
                        </button>
                    </form>
                </div>
            </section>

            <section class="courses-grid">
                ${
                    state.courses.length === 0
                        ? `
                        <div class="bronze-frame">
                            <div class="parchment-panel course-card">
                                <p>No courses yet. Add one above or load the sample semester.</p>
                                <button type="button" id="courses-load-demo" class="bronze-btn bronze-btn--amber">
                                    Load Demo Semester
                                </button>
                            </div>
                        </div>
                        `
                        : state.courses
                              .map((course) => {
                                  const courseEvals = state.evaluations.filter(
                                      (ev) => ev.courseId === course.id,
                                  );
                                  const standing =
                                      calculateCourseStanding(courseEvals);
                                  const gradeDisplay =
                                      standing.currentGrade !== null
                                          ? `${standing.currentGrade.toFixed(1)}%`
                                          : "No grades yet";
                                  const color = resolveCourseColor(
                                      course.color,
                                  );
                                  const sim = simulateCourseGrade(
                                      courseEvals,
                                      course.targetGrade,
                                  );

                                  const evalRowsHtml =
                                      courseEvals.length === 0
                                          ? `<li class="meta-text">No exams or assignments yet.</li>`
                                          : courseEvals
                                                .map(
                                                    (ev) => `
                                            <li class="eval-row">
                                                <div class="eval-row__info">
                                                    <span class="eval-row__title">${escapeHtml(ev.title)}</span>
                                                    <span class="eval-row__meta meta-text lining-nums">
                                                        ${ev.weight}% &middot; Due ${ev.dueDate}
                                                    </span>
                                                </div>
                                                <div class="eval-row__controls">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        step="0.5"
                                                        class="eval-score-input lining-nums"
                                                        placeholder="--"
                                                        value="${ev.score ?? ""}"
                                                        data-eval-id="${ev.id}"
                                                    />
                                                    <span class="eval-percent">%</span>
                                                    <button
                                                        type="button"
                                                        class="eval-delete-btn"
                                                        data-delete-eval="${ev.id}"
                                                        title="Delete evaluation"
                                                    >
                                                        &times;
                                                    </button>
                                                </div>
                                            </li>
                                        `,
                                                )
                                                .join("");

                                  return `
                                        <article class="bronze-frame">
                                            <div class="parchment-panel course-card">
                                                <header class="course-card__header">
                                                    <div class="course-card__title-group">
                                                        <span
                                                            class="glass-pane glass-pill"
                                                            data-course-color="${color}"
                                                        >
                                                            ${escapeHtml(course.code)}
                                                        </span>
                                                        <h3 class="course-card__name">${escapeHtml(course.name)}</h3>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        class="bronze-btn bronze-btn--ivory bronze-btn--compact delete-course-btn"
                                                        data-course-id="${course.id}"
                                                    >
                                                        Delete
                                                    </button>
                                                </header>

                                                <div class="course-card__stats lining-nums">
                                                    <span><strong>Current:</strong> ${gradeDisplay}</span>
                                                    <span><strong>Target:</strong> ${course.targetGrade}%</span>
                                                    <span><strong>Left:</strong> ${standing.remainingWeight}%</span>
                                                </div>
                                                ${renderRiskBadgeHtml(courseEvals.length, sim)}
                                                <ul class="eval-list">
                                                    ${evalRowsHtml}
                                                </ul>

                                                <footer class="course-card__footer">
                                                    <button
                                                        type="button" class="bronze-btn bronze-btn--ivory bronze-btn--compact"
                                                        data-simulate-course="${course.id}">
                                                        Simulate
                                                    </button>
                                                    <button
                                                        type="button" class="bronze-btn bronze-btn--amber bronze-btn--compact"
                                                        data-open-eval-modal="${course.id}">
                                                        + Add evaluation
                                                    </button>
                                                </footer>
                                            </div>
                                        </article>
                                    `;
                              })
                              .join("")
                }
            </section>
            <dialog id="add-eval-dialog" class="eval-dialog bronze-frame">
                <div class="parchment-panel eval-dialog__body">
                    <header class="eval-dialog__header">
                        <h3 class="heading-panel">Add Evaluation</h3>
                        <button type="button" id="close-eval-dialog" class="eval-delete-btn" aria-label="Close">
                            &times;
                        </button>
                    </header>

                    <form id="add-eval-form" class="eval-dialog__form">
                        <input type="hidden" id="eval-course-id" />

                        <label class="eval-field">
                            <span>Title</span>
                            <input type="text" id="eval-title" class="input" placeholder="e.g. Midterm Exam" required />
                        </label>

                        <div class="eval-field-row">
                            <label class="eval-field">
                                <span>Weight (%)</span>
                                <input type="number" id="eval-weight" class="input" min="1" max="100" value="20" required />
                            </label>

                            <label class="eval-field">
                                <span>Score (%) optional</span>
                                <input type="number" id="eval-score" class="input" min="0" max="100" step="0.5" placeholder="--" />
                            </label>
                        </div>

                        <label class="eval-field">
                            <span>Due Date</span>
                            <input type="date" id="eval-due" class="input" required />
                        </label>

                        <div class="eval-dialog__actions">
                            <button type="button" id="cancel-eval-dialog" class="bronze-btn bronze-btn--ivory">
                                Cancel
                            </button>
                            <button type="submit" class="bronze-btn bronze-btn--amber">
                                Save Evaluation
                            </button>
                        </div>
                    </form>
                </div>
            </dialog>
        </div>
    `;

    const form = container.querySelector<HTMLFormElement>("#add-course-form");
    form?.addEventListener("submit", (event) => {
        event.preventDefault();

        const codeInput =
            container.querySelector<HTMLInputElement>("#course-code");
        const nameInput =
            container.querySelector<HTMLInputElement>("#course-name");
        const targetInput =
            container.querySelector<HTMLInputElement>("#course-target");
        const colorInput =
            container.querySelector<HTMLSelectElement>("#course-color");

        if (!codeInput || !nameInput || !targetInput || !colorInput) {
            return;
        }

        const code = codeInput.value.trim();
        const name = nameInput.value.trim();
        const targetGrade = Number(targetInput.value);
        const color = colorInput.value;

        if (!code || !name || Number.isNaN(targetGrade)) {
            return;
        }

        addCourse(code, name, color, targetGrade);
    });

    container
        .querySelectorAll<HTMLButtonElement>(".delete-course-btn")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const courseId = btn.dataset.courseId;
                if (courseId) {
                    deleteCourse(courseId);
                }
            });
        });

    // demo button when courses list is empty
    container
        .querySelector("#courses-load-demo")
        ?.addEventListener("click", () => loadDemoData());

    container
        .querySelectorAll<HTMLButtonElement>("[data-simulate-course]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const courseId = btn.dataset.simulateCourse;
                if (!courseId) return;
                selectSimulatorCourse(courseId);
                setView("simulator");
            });
        });
    // delete evaluation
    container
        .querySelectorAll<HTMLButtonElement>("[data-delete-eval]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = btn.dataset.deleteEval;
                if (id) deleteEvaluation(id);
            });
        });

    // edit evaluation score inline
    container
        .querySelectorAll<HTMLInputElement>(".eval-score-input")
        .forEach((input) => {
            input.addEventListener("change", () => {
                const id = input.dataset.evalId;
                if (!id) return;
                const raw = input.value.trim();
                const score = raw === "" ? undefined : Number(raw);
                if (score !== undefined && Number.isNaN(score)) return;
                updateEvaluationScore(id, score);
            });
        });
    // open and submit the add evaluation modal
    const evalDialog =
        container.querySelector<HTMLDialogElement>("#add-eval-dialog");
    const evalForm = container.querySelector<HTMLFormElement>("#add-eval-form");
    const evalCourseInput =
        container.querySelector<HTMLInputElement>("#eval-course-id");

    container
        .querySelectorAll<HTMLButtonElement>("[data-open-eval-modal]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const courseId = btn.dataset.openEvalModal;
                if (!courseId || !evalDialog || !evalCourseInput) return;
                evalForm?.reset();
                evalCourseInput.value = courseId;
                evalDialog.showModal();
            });
        });

    container
        .querySelector("#close-eval-dialog")
        ?.addEventListener("click", () => evalDialog?.close());

    container
        .querySelector("#cancel-eval-dialog")
        ?.addEventListener("click", () => evalDialog?.close());

    evalForm?.addEventListener("submit", (event) => {
        event.preventDefault();

        const titleInput =
            container.querySelector<HTMLInputElement>("#eval-title");
        const weightInput =
            container.querySelector<HTMLInputElement>("#eval-weight");
        const scoreInput =
            container.querySelector<HTMLInputElement>("#eval-score");
        const dueInput = container.querySelector<HTMLInputElement>("#eval-due");

        if (
            !evalCourseInput ||
            !titleInput ||
            !weightInput ||
            !scoreInput ||
            !dueInput
        ) {
            return;
        }

        const courseId = evalCourseInput.value;
        const title = titleInput.value.trim();
        const weight = Number(weightInput.value);
        const rawScore = scoreInput.value.trim();
        const score = rawScore === "" ? undefined : Number(rawScore);
        const dueDate = dueInput.value;

        if (!courseId || !title || Number.isNaN(weight) || !dueDate) return;
        if (score !== undefined && Number.isNaN(score)) return;

        addEvaluation(courseId, title, weight, dueDate, score);
        evalDialog?.close();
    });
}
