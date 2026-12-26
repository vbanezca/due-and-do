import { addCourse, deleteCourse, getState } from "../store/appStore";
import { calculateCourseStanding } from "../engine/gradeMath";

export function renderCourses(container: HTMLElement): void {
    const state = getState();

    container.innerHTML = `
        <section class="card">
            <h2>Add Course</h2>
            <form id="add-course-form" class="grid-2">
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
                <button type="submit" class="btn btn-primary">Add Course</button>
            </form>
        </section>

        <section class="grid-2">
            ${
                state.courses.length === 0
                    ? `<div class="card"><p>No courses yet. Add one above or load the demo semester from the Dashboard.</p></div>`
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

                              return `
                                        <div class="card course-card" style="border-left: 4px solid ${course.color};">
                                        <div class="course-card-header">
                                            <span class="badge" style="background-color: ${course.color};">${course.code}</span>
                                            <button
                                                class="btn delete-course-btn"
                                                data-course-id="${course.id}"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                        <h3>${course.name}</h3>
                                        <p>Target Grade: <strong>${course.targetGrade}%</strong></p>
                                        <p>Current Standing: <strong>${gradeDisplay}</strong></p>
                                    </div>
                                `;
                          })
                          .join("")
            }
        </section>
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
}
