import {
    addTask,
    deleteTask,
    getState,
    loadDemoData,
    toggleTaskComplete,
} from "../store/appStore";
import { rankTasksByROI } from "../engine/priorityEngine";
import { resolveCourseColor } from "../constants/courseColors";

type StatusFilter = "all" | "active" | "done";

let statusFilter: StatusFilter = "all";
let courseFilter = "all";
let searchQuery = "";

export function renderTasks(container: HTMLElement): void {
    const state = getState();
    const rankedActive = rankTasksByROI(state.tasks, state.evaluations).map(
        (item) => item.task,
    );
    const completedTasks = state.tasks.filter((task) => task.completed);

    // active tasks stay sorted by priority, completed tasks go after
    const orderedTasks = [...rankedActive, ...completedTasks];
    const query = searchQuery.trim().toLowerCase();

    const filteredTasks = orderedTasks.filter((task) => {
        if (statusFilter === "active" && task.completed) return false;
        if (statusFilter === "done" && !task.completed) return false;
        if (courseFilter !== "all" && task.courseId !== courseFilter) {
            return false;
        }
        if (query && !task.title.toLowerCase().includes(query)) {
            return false;
        }
        return true;
    });

    const rowsHtml =
        filteredTasks.length === 0
            ? `<li class="tasks-empty-filter meta-text">No tasks match your current filters.</li>`
            : filteredTasks
                  .map((task) => {
                      const course = state.courses.find(
                          (c) => c.id === task.courseId,
                      );
                      const linkedEval = state.evaluations.find(
                          (ev) => ev.id === task.evaluationId,
                      );
                      const color = course
                          ? resolveCourseColor(course.color)
                          : "blue";
                      const remaining = Math.max(
                          0,
                          task.estimatedMinutes - task.actualMinutes,
                      );

                      const metaParts = [
                          `Due ${task.dueDate}`,
                          `${remaining}m left`,
                      ];
                      if (linkedEval) {
                          metaParts.unshift(`Weight: ${linkedEval.weight}%`);
                      }

                      return `
                            <li class="task-item ${task.completed ? "task-item--done" : ""}">
                            <label class="task-item__check">
                                <input
                                    type="checkbox"
                                    class="task-checkbox"
                                    data-task-id="${task.id}"
                                    ${task.completed ? "checked" : ""}
                                />
                                <span class="task-item__text">
                                    <span class="task-item__title">${task.title}</span>
                                    <span class="task-item__meta meta-text lining-nums">
                                        ${metaParts.join(" &middot; ")}
                                    </span>
                                </span>
                            </label>

                            <div class="task-item__actions">
                                ${
                                    course
                                        ? `<span class="glass-pane glass-pill" data-course-color="${color}">${course.code}</span>`
                                        : ""
                                }
                                <button
                                    type="button"
                                    class="eval-delete-btn"
                                    data-delete-task="${task.id}"
                                    title="Delete task"
                                >
                                    &times;
                                </button>
                            </div>
                        </li>
                    `;
                  })
                  .join("");

    container.innerHTML = `
        <div class="tasks-view">
            <section class="bronze-frame">
                <div class="parchment-panel tasks-panel">
                    <h2 class="heading-panel">Add Task</h2>
                    ${
                        state.courses.length === 0
                            ? `
                            <p>Add a course first or load the sample semester to create tasks.</p>
                            <button type="button" id="tasks-load-demo" class="bronze-btn bronze-btn--amber">
                                Load Demo Semester
                            </button>
                            `
                            : `
                            <form id="add-task-form" class="course-form-grid">
                                <select id="task-course" class="input" required>
                                    ${state.courses
                                        .map(
                                            (course) =>
                                                `<option value="${course.id}">${course.code} - ${course.name}</option>`,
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
                                    placeholder="Est. minutes"
                                    min="5"
                                    step="5"
                                    value="45"
                                    required
                                />
                                <button type="submit" class="bronze-btn bronze-btn--amber">
                                    + Add Task
                                </button>
                            </form>
                            `
                    }
                </div>
            </section>

            <section class="bronze-frame">
                <div class="parchment-panel tasks-panel">
                    <header class="tasks-header">
                        <h2 class="heading-panel">All Tasks</h2>
                        <span class="meta-text lining-nums">
                            Showing ${filteredTasks.length} of ${state.tasks.length}
                        </span>
                    </header>

                    <div class="tasks-toolbar">
                        <div class="tasks-tabs" role="group" aria-label="Filter by status">
                            <button
                                type="button"
                                class="tasks-tab ${statusFilter === "all" ? "is-active" : ""}"
                                data-status-filter="all"
                            >
                                All
                            </button>
                            <button
                                type="button"
                                class="tasks-tab ${statusFilter === "active" ? "is-active" : ""}"
                                data-status-filter="active"
                            >
                                Active
                            </button>
                            <button
                                type="button"
                                class="tasks-tab ${statusFilter === "done" ? "is-active" : ""}"
                                data-status-filter="done"
                            >
                                Done
                            </button>
                        </div>

                        <select id="tasks-course-filter" class="input tasks-select" aria-label="Filter by course">
                            <option value="all" ${courseFilter === "all" ? "selected" : ""}>All courses</option>
                            ${state.courses
                                .map(
                                    (c) => `
                                    <option value="${c.id}" ${courseFilter === c.id ? "selected" : ""}>
                                        ${c.code} - ${c.name}
                                    </option>
                                `,
                                )
                                .join("")}
                        </select>

                        <input
                            type="search"
                            id="tasks-search-input"
                            class="input tasks-search"
                            placeholder="Search tasks..."
                            value="${searchQuery}"
                        />
                    </div>

                    <ul class="tasks-list">
                        ${rowsHtml}
                    </ul>
                </div>
            </section>
        </div>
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

    // demo button if no courses exist yet
    container
        .querySelector("#tasks-load-demo")
        ?.addEventListener("click", () => loadDemoData());

    // status filter buttons
    container
        .querySelectorAll<HTMLButtonElement>("[data-status-filter]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const next = btn.dataset.statusFilter as
                    | StatusFilter
                    | undefined;
                if (!next) return;
                statusFilter = next;
                renderTasks(container);
            });
        });

    // course dropdown filter
    const courseFilterSelect = container.querySelector<HTMLSelectElement>(
        "#tasks-course-filter",
    );
    courseFilterSelect?.addEventListener("change", () => {
        courseFilter = courseFilterSelect.value;
        renderTasks(container);
    });

    // live search (keep focus at end of input after rerender)
    const searchInput = container.querySelector<HTMLInputElement>(
        "#tasks-search-input",
    );
    searchInput?.addEventListener("input", () => {
        searchQuery = searchInput.value;
        renderTasks(container);
        const freshInput = container.querySelector<HTMLInputElement>(
            "#tasks-search-input",
        );
        if (freshInput) {
            freshInput.focus();
            freshInput.setSelectionRange(
                freshInput.value.length,
                freshInput.value.length,
            );
        }
    });

    // delete task
    container
        .querySelectorAll<HTMLButtonElement>("[data-delete-task]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = btn.dataset.deleteTask;
                if (id) deleteTask(id);
            });
        });
}
