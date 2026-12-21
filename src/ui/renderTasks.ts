import { addTask, getState, toggleTaskComplete } from "../store/appStore";
import { rankTasksByROI } from "../engine/priorityEngine";

export function renderTasks(container: HTMLElement): void {
    const state = getState();
    const rankedActive = rankTasksByROI(state.tasks, state.evaluations);
    const completedTasks = state.tasks.filter((task) => task.completed);

    container.innerHTML = `
        <section class="card">
            <h2>Add Task</h2>
            ${
                state.courses.length === 0
                    ? `<p>Add a course first (or load the demo semester on the Dashboard) before creating tasks.</p>`
                    : `
                        <form id="add-task-form" class="grid-2">
                            <select id="task-course" class="input" required>
                                ${state.courses
                                    .map(
                                        (course) =>
                                            `<option value="${course.id}">${course.code} — ${course.name}</option>`,
                                    )
                                    .join("")}
                            </select>
                            <input
                                type="text"
                                id="task-title"
                                class="input"
                                placeholder="Task title (e.g., Practice Exam 1)"
                                required
                            />
                            <input
                                type="date"
                                id="task-due-date"
                                class="input"
                                required
                            />
                            <input
                                type="number"
                                id="task-minutes"
                                class="input"
                                placeholder="Estimated minutes"
                                min="5"
                                step="5"
                                value="45"
                                required
                            />
                            <button type="submit" class="btn btn-primary">Add Task</button>
                        </form>
                    `
            }
        </section>

        <section class="card">
            <h2>Active Tasks (Ranked by ROI)</h2>
            ${
                rankedActive.length === 0
                    ? `<p>No active tasks right now.</p>`
                    : `
                        <ul class="task-list">
                            ${rankedActive
                                .map((item) => {
                                    const course = state.courses.find(
                                        (c) => c.id === item.task.courseId,
                                    );
                                    const badgeColor = course
                                        ? course.color
                                        : "#64748b";
                                    const badgeCode = course
                                        ? course.code
                                        : "COURSE";

                                    return `
                                        <li class="task-item">
                                            <label>
                                                <input
                                                    type="checkbox"
                                                    class="task-checkbox"
                                                    data-task-id="${item.task.id}"
                                                />
                                                <span>
                                                    <strong>${item.task.title}</strong>
                                                    <span class="badge" style="background-color: ${badgeColor};">${badgeCode}</span>
                                                    <small>Due: ${item.task.dueDate} · ${item.task.estimatedMinutes}m</small>
                                                </span>
                                            </label>
                                            <span class="roi-pill">${Math.round(item.roi.score)}</span>
                                        </li>
                                    `;
                                })
                                .join("")}
                        </ul>
                    `
            }
        </section>

        <section class="card">
            <h2>Completed Tasks (${completedTasks.length})</h2>
            ${
                completedTasks.length === 0
                    ? `<p>No completed tasks yet.</p>`
                    : `
                        <ul class="task-list">
                            ${completedTasks
                                .map((task) => {
                                    const course = state.courses.find(
                                        (c) => c.id === task.courseId,
                                    );
                                    const badgeCode = course
                                        ? course.code
                                        : "COURSE";

                                    return `
                                        <li class="task-item completed">
                                            <label>
                                                <input
                                                    type="checkbox"
                                                    class="task-checkbox"
                                                    data-task-id="${task.id}"
                                                    checked
                                                />
                                                <span>
                                                    <s>${task.title}</s>
                                                    <small>${badgeCode} · Due: ${task.dueDate}</small>
                                                </span>
                                            </label>
                                        </li>
                                    `;
                                })
                                .join("")}
                        </ul>
                    `
            }
        </section>
    `;

    const form = container.querySelector<HTMLFormElement>("#add-task-form");
    form?.addEventListener("submit", (event) => {
        event.preventDefault();

        const courseSelect =
            container.querySelector<HTMLSelectElement>("#task-course");
        const titleInput =
            container.querySelector<HTMLInputElement>("#task-title");
        const dueDateInput =
            container.querySelector<HTMLInputElement>("#task-due-date");
        const minutesInput =
            container.querySelector<HTMLInputElement>("#task-minutes");

        if (!courseSelect || !titleInput || !dueDateInput || !minutesInput) {
            return;
        }

        const courseId = courseSelect.value;
        const title = titleInput.value.trim();
        const dueDate = dueDateInput.value;
        const estimatedMinutes = Number(minutesInput.value);

        if (!courseId || !title || !dueDate || Number.isNaN(estimatedMinutes)) {
            return;
        }

        addTask(courseId, title, dueDate, estimatedMinutes);
    });

    container
        .querySelectorAll<HTMLInputElement>(".task-checkbox")
        .forEach((checkbox) => {
            checkbox.addEventListener("change", () => {
                const taskId = checkbox.dataset.taskId;
                if (taskId) {
                    toggleTaskComplete(taskId);
                }
            });
        });
}
