import { getState, loadDemoData, toggleTaskComplete } from "../store/appStore";
import { rankTasksByROI } from "../engine/priorityEngine";

export function renderDashboard(container: HTMLElement): void {
    const state = getState();
    if (state.courses.length === 0) {
        container.innerHTML = `
        <section class="card">
            <h2>Welcome to due & do</h2>
            <p>No courses yet. Load a sample semester to see your ROI dashboard in action. </p>
            <button id="load-demo-btn" class="btn btn-primary">Load Demo Semester</button>
        </section>
    `;
        container
            .querySelector("#load-demo-btn")
            ?.addEventListener("click", () => {
                loadDemoData();
            });
        return;
    }
    const ranked = rankTasksByROI(state.tasks, state.evaluations);
    const toptask = ranked[0];
    const nextTasks = ranked.slice(1, 5);
    const activeCount = state.tasks.filter((t) => !t.completed).length;
    const completedCount = state.tasks.filter((t) => t.completed).length;
    container.innerHTML = `
    <section class="stats-row">
        <div class="stat-card">
            <span>Courses</span>
            <strong>${state.courses.length}</strong>
        </div>
        <div class="stat-card">
            <span>Active Tasks</span>
            <strong>${activeCount}</strong>
        </div>
        <div class="stat-card">
            <span>Completed</span>
            <strong>${completedCount}</strong>
        </div>
    </section>

    <section class="card hero-card">
        <h2>Up Next (Highest ROI)</h2>
        ${
            toptask
                ? `
                <h3>${toptask.task.title}</h3>
                <p class="roi-score">ROI Score: ${Math.round(toptask.roi.score)}</p>
                <div class="reasons">
                ${toptask.roi.reasons.map((r) => `<span class="badge">${r}</span>`).join("")}
                </div>
            `
                : `<p>All tasks completed! Great job.</p>`
        }
    </section>

    <section class="card">
        <h2>Next Tasks</h2>
        <ul class="task-list">
            ${nextTasks
                .map(
                    (item) => `
                <li class="task-item">
                    <label>
                    <input
                        type="checkbox"
                        class="task-checkbox"
                        data-task-id="${item.task.id}"
                    />
                    <span>${item.task.title}</span>
                    </label>
                    <span class="roi-pill">${Math.round(item.roi.score)}</span>
                </li>
                `,
                )
                .join("")}
        </ul>
    </section>
    `;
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
