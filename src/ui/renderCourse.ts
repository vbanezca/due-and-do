import {
    addCourse,
    deleteCourse,
    deleteEvaluation,
    getState,
    loadDemoData,
    updateEvaluationScore,
} from "../store/appStore";
import { calculateCourseStanding } from "../engine/gradeMath";
import { resolveCourseColor } from "../constants/courseColors";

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
                        <input
                            type="color"
                            id="course-color"
                            class="input"
                            value="#3b82f6"
                            title="Course Color"
                        />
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

                                  const evalRowsHtml =
                                      courseEvals.length === 0
                                          ? `<li class="meta-text">No exams or assignments yet.</li>`
                                          : courseEvals
                                                .map(
                                                    (ev) => `
                                            <li class="eval-row">
                                                <div class="eval-row__info">
                                                    <span class="eval-row__title">${ev.title}</span>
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
                                                            ${course.code}
                                                        </span>
                                                        <h3 class="course-card__name">${course.name}</h3>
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

                                                <ul class="eval-list">
                                                    ${evalRowsHtml}
                                                </ul>
                                            </div>
                                        </article>
                                    `;
                              })
                              .join("")
                }
            </section>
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
            container.querySelector<HTMLInputElement>("#course-color");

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
}
