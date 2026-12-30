import {
    addSubtask,
    addTask,
    deleteSubtask,
    deleteTask,
    getState,
    loadDemoData,
    restoreTask,
    toggleSubtask,
    toggleTaskComplete,
    updateTask,
} from "../store/appStore";
import { rankTasksByROI } from "../engine/priorityEngine";
import { getSubtaskProgress } from "../engine/taskGraph";
import { resolveCourseColor } from "../constants/courseColors";
import type { Task } from "../types/models";
import { escapeHtml } from "./escapeHtml";

type StatusFilter = "all" | "active" | "done";

let statusFilter: StatusFilter = "all";
let courseFilter = "all";
let searchQuery = "";
let lastDeletedTask: Task | null = null;
let undoTimerId: number | null = null;
// keeps subtask drawers open across store re-renders
const expandedTaskIds = new Set<string>();


export function renderTasks(container: HTMLElement): void {
    const state = getState();
    if (
        courseFilter !== "all" &&
        !state.courses.some((c) => c.id === courseFilter)
    ) {
        courseFilter = "all";
    }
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
                          : "cerulean";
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

                      const progress = getSubtaskProgress(task);
                      const isExpanded = expandedTaskIds.has(task.id);
                      const pct =
                          progress.total > 0
                              ? Math.round(
                                    (progress.done / progress.total) * 100,
                              )
                              : 0;

                      const stepsBtnHtml =
                          progress.total > 0
                              ? `
                                <button
                                    type="button"
                                    class="subtask-toggle-btn lining-nums"
                                    data-toggle-subtasks="${task.id}"
                                    aria-expanded="${isExpanded}"
                                >
                                    <span>${progress.done}/${progress.total} steps</span>
                                    <span class="subtask-mini-bar" aria-hidden="true">
                                        <span class="subtask-mini-bar__fill" style="width: ${pct}%"></span>
                                    </span>
                                </button>
                            `
                              : `
                                <button
                                    type="button"
                                    class="subtask-toggle-btn"
                                    data-toggle-subtasks="${task.id}"
                                    aria-expanded="${isExpanded}"
                                >
                                    + Steps
                                </button>
                            `;

                      const subtasks = task.subtasks ?? [];
                      const drawerHtml = !isExpanded                          ? ""
                          : `
                            <div class="subtask-drawer">
                                <ul class="subtask-list">
                                    ${
                                        subtasks.length === 0
                                            ? `<li class="meta-text">No steps yet. Break this task down below.</li>`
                                            : subtasks                                                  .map(
                                                      (sub) => `
                                                    <li class="subtask-item ${sub.done ? "subtask-item--done" : ""}">
                                                        <label class="subtask-item__check">
                                                            <input
                                                                type="checkbox"
                                                                class="bronze-checkbox"
                                                                data-subtask-toggle
                                                                data-task-id="${task.id}"
                                                                data-subtask-id="${sub.id}"
                                                                ${sub.done ? "checked" : ""}
                                                            />
                                                            <span class="subtask-item__title">${escapeHtml(sub.title)}</span>
                                                        </label>
                                                        <button
                                                            type="button"
                                                            class="eval-delete-btn"
                                                            data-subtask-delete
                                                            data-task-id="${task.id}"
                                                            data-subtask-id="${sub.id}"
                                                            title="Remove step"
                                                        >
                                                            &times;
                                                        </button>
                                                    </li>
                                                `,
                                            )
                                                  .join("")
                                    }
                                </ul>
                                <form class="subtask-add-form" data-subtask-form="${task.id}">
                                    <input
                                        type="text"
                                        class="input subtask-add-input"
                                        placeholder="Add a step..."
                                        required
                                    />
                                    <button type="submit" class="bronze-btn bronze-btn--ivory bronze-btn--compact">
                                        Add
                                    </button>
                                </form>
                            </div>
                        `;

                      return `
                        <li class="task-row-wrap">
                            <div class="task-item ${task.completed ? "task-item--done" : ""}">
                                <label class="task-item__check">
                                    <input
                                        type="checkbox"
                                        class="task-checkbox bronze-checkbox"
                                        data-task-id="${task.id}"
                                        ${task.completed ? "checked" : ""}
                                    />
                                    <span class="task-item__text">
                                        <span class="task-item__title">${escapeHtml(task.title)}</span>
                                        <span class="task-item__meta meta-text lining-nums">
                                            ${metaParts.join(" &middot; ")}
                                        </span>
                                    </span>
                                </label>

                                <div class="task-item__actions">
                                    ${stepsBtnHtml}
                                    ${
                                        course                                            ? `<span class="glass-pane glass-pill" data-course-color="${color}">${escapeHtml(course.code)}</span>`
                                            : ""
                                    }

                                    <button
                                        type="button"
                                        class="task-edit-btn"
                                        data-edit-task="${task.id}"
                                        title="Edit task"
                                    >
                                        Edit
                                    </button>

                                    <button
                                        type="button"
                                        class="eval-delete-btn"
                                        data-delete-task="${task.id}"
                                        title="Delete task"
                                    >
                                        &times;
                                    </button>
                                </div>
                            </div>
                            ${drawerHtml}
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
                                                `<option value="${course.id}">${escapeHtml(course.code)} - ${escapeHtml(course.name)}</option>`,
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
                                        ${escapeHtml(c.code)} - ${escapeHtml(c.name)}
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
                            value="${escapeHtml(searchQuery)}"
                        />
                    </div>

                    <ul class="tasks-list">
                        ${rowsHtml}
                    </ul>
                </div>
            </section>
            ${
                lastDeletedTask
                    ? `
                    <div class="undo-toast bronze-frame" role="status">
                        <div class="parchment-panel undo-toast__body">
                            <span>Deleted "${escapeHtml(lastDeletedTask.title)}"</span>
                            <button type="button" id="undo-delete-btn" class="bronze-btn bronze-btn--amber bronze-btn--compact">
                                Undo
                            </button>
                        </div>
                    </div>
                    `
                    : ""
            }

            <dialog id="edit-task-dialog" class="eval-dialog bronze-frame">
                <div class="parchment-panel eval-dialog__body">
                    <header class="eval-dialog__header">
                        <h3 class="heading-panel">Edit Task</h3>
                        <button type="button" id="close-edit-task" class="eval-delete-btn" aria-label="Close">
                            &times;
                        </button>
                    </header>

                    <form id="edit-task-form" class="eval-dialog__form">
                        <input type="hidden" id="edit-task-id" />

                        <label class="eval-field">
                            <span>Title</span>
                            <input type="text" id="edit-task-title" class="input" required />
                        </label>

                        <label class="eval-field">
                            <span>Course</span>
                            <select id="edit-task-course" class="input" required>
                                ${state.courses
                                    .map(
                                        (c) =>
                                            `<option value="${c.id}">${escapeHtml(c.code)} - ${escapeHtml(c.name)}</option>`,
                                    )
                                    .join("")}
                            </select>
                        </label>

                        <label class="eval-field">
                            <span>Linked Evaluation (optional)</span>
                            <select id="edit-task-eval" class="input">
                                <option value="">None</option>
                                ${state.evaluations
                                    .map(
                                        (ev) =>
                                            `<option value="${ev.id}">${escapeHtml(ev.title)} (${ev.weight}%)</option>`,
                                    )
                                    .join("")}
                            </select>
                        </label>

                        <div class="eval-field-row">
                            <label class="eval-field">
                                <span>Due Date</span>
                                <input type="date" id="edit-task-due" class="input" required />
                            </label>

                            <label class="eval-field">
                                <span>Est. Minutes</span>
                                <input type="number" id="edit-task-minutes" class="input" min="5" step="5" required />
                            </label>
                        </div>

                        <div class="eval-dialog__actions">
                            <button type="button" id="cancel-edit-task" class="bronze-btn bronze-btn--ivory">
                                Cancel
                            </button>
                            <button type="submit" class="bronze-btn bronze-btn--amber">
                                Save Changes
                            </button>
                        </div>
                    </form>
                </div>
            </dialog>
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
    // expand or collapse subtask drawer
    container        .querySelectorAll<HTMLButtonElement>("[data-toggle-subtasks]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const taskId = btn.dataset.toggleSubtasks;
                if (!taskId) return;
                if (expandedTaskIds.has(taskId)) {
                    expandedTaskIds.delete(taskId);
} else {
                    expandedTaskIds.add(taskId);
}
                renderTasks(container);
        });
        });

    // toggle a single subtask checkbox
    container        .querySelectorAll<HTMLInputElement>("[data-subtask-toggle]")
        .forEach((checkbox) => {
            checkbox.addEventListener("change", () => {
                const taskId = checkbox.dataset.taskId;
                const subtaskId = checkbox.dataset.subtaskId;
                if (taskId && subtaskId) {
                    toggleSubtask(taskId, subtaskId);
}
            });
        });

    // delete a single subtask
    container        .querySelectorAll<HTMLButtonElement>("[data-subtask-delete]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const taskId = btn.dataset.taskId;
                const subtaskId = btn.dataset.subtaskId;
                if (taskId && subtaskId) {
                    deleteSubtask(taskId, subtaskId);
}
            });
        });

    // add a new subtask inside an open drawer and keep focus on its input
    container        .querySelectorAll<HTMLFormElement>("[data-subtask-form]")
        .forEach((subForm) => {
            subForm.addEventListener("submit", (event) => {
                event.preventDefault();
                const taskId = subForm.dataset.subtaskForm;
                const input =
                    subForm.querySelector<HTMLInputElement>(
                        ".subtask-add-input",
        );
                if (!taskId || !input) return;

                const title = input.value.trim();
                if (!title) return;

                expandedTaskIds.add(taskId);
                addSubtask(taskId, title);

                const freshInput = container.querySelector<HTMLInputElement>(
                    `[data-subtask-form="${taskId}"] .subtask-add-input`,
        );
                freshInput?.focus();
            });
        });
)})})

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

    // delete task and show undo toast for 5 seconds
    container
        .querySelectorAll<HTMLButtonElement>("[data-delete-task]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = btn.dataset.deleteTask;
                if (!id) return;
                const removed = deleteTask(id);
                if (!removed) return;

                lastDeletedTask = removed;
                if (undoTimerId !== null) window.clearTimeout(undoTimerId);
                undoTimerId = window.setTimeout(() => {
                    lastDeletedTask = null;
                    undoTimerId = null;
                    if (container.querySelector(".tasks-view")) {
                        renderTasks(container);
                    }
                }, 5000);

                renderTasks(container);
            });
        });

    // undo button
    container
        .querySelector("#undo-delete-btn")
        ?.addEventListener("click", () => {
            if (!lastDeletedTask) return;
            const toRestore = lastDeletedTask;
            lastDeletedTask = null;
            if (undoTimerId !== null) {
                window.clearTimeout(undoTimerId);
                undoTimerId = null;
            }
            restoreTask(toRestore);
        });

    // edit task modal
    const editDialog =
        container.querySelector<HTMLDialogElement>("#edit-task-dialog");
    const editForm =
        container.querySelector<HTMLFormElement>("#edit-task-form");
    const editIdInput =
        container.querySelector<HTMLInputElement>("#edit-task-id");
    const editTitleInput =
        container.querySelector<HTMLInputElement>("#edit-task-title");
    const editCourseSelect =
        container.querySelector<HTMLSelectElement>("#edit-task-course");
    const editEvalSelect =
        container.querySelector<HTMLSelectElement>("#edit-task-eval");
    const editDueInput =
        container.querySelector<HTMLInputElement>("#edit-task-due");
    const editMinutesInput =
        container.querySelector<HTMLInputElement>("#edit-task-minutes");

    container
        .querySelectorAll<HTMLButtonElement>("[data-edit-task]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const id = btn.dataset.editTask;
                const task = state.tasks.find((item) => item.id === id);
                if (
                    !task ||
                    !editDialog ||
                    !editIdInput ||
                    !editTitleInput ||
                    !editCourseSelect ||
                    !editEvalSelect ||
                    !editDueInput ||
                    !editMinutesInput
                ) {
                    return;
                }

                editIdInput.value = task.id;
                editTitleInput.value = task.title;
                editCourseSelect.value = task.courseId;
                editEvalSelect.value = task.evaluationId ?? "";
                editDueInput.value = task.dueDate;
                editMinutesInput.value = String(task.estimatedMinutes);
                editDialog.showModal();
            });
        });

    container
        .querySelector("#close-edit-task")
        ?.addEventListener("click", () => editDialog?.close());

    container
        .querySelector("#cancel-edit-task")
        ?.addEventListener("click", () => editDialog?.close());

    editForm?.addEventListener("submit", (event) => {
        event.preventDefault();
        if (
            !editIdInput ||
            !editTitleInput ||
            !editCourseSelect ||
            !editEvalSelect ||
            !editDueInput ||
            !editMinutesInput
        ) {
            return;
        }

        const minutes = Number(editMinutesInput.value);
        if (Number.isNaN(minutes) || minutes <= 0) return;

        updateTask(editIdInput.value, {
            title: editTitleInput.value,
            courseId: editCourseSelect.value,
            evaluationId: editEvalSelect.value || undefined,
            dueDate: editDueInput.value,
            estimatedMinutes: minutes,
        });
        editDialog?.close();
    });
}
