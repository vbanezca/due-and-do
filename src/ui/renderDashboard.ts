import { getState, loadDemoData, toggleTaskComplete } from "../store/appStore";
import { rankTasksByROI } from "../engine/priorityEngine";
import { setView } from "./router";
import { createStatBridgeSvg } from "./stainedGlassSvg";

function formatStatCount(count: number): string {
    return String(count).padStart(2, "0");
}

const HERO_LEAF_SVG = `
    <svg class="hero-leaf" viewBox="0 0 36 22" aria-hidden="true">
    <path
        d="M 2 20 Q 12 2 34 2 Q 24 19 2 20 Z"
        fill="#d7f2fc"
        stroke="#3d2a23"
        stroke-width="1.8"
    />
    <path d="M 10 17 L 26 5" stroke="#c89f74" stroke-width="1.6" stroke-linecap="round" />
    <path d="M 17 11 Q 22 12 28 11" fill="none" stroke="#f0a3bc" stroke-width="2" stroke-opacity="0.75" />
    </svg>
`;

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
    let heroInnerHtml = "";

    if (!toptask) {
        heroInnerHtml = `
        <div class="hero-content">
            <h2 class="heading-hero">All caught up</h2>
            <p class="meta-text">Add a new task or jump into a free Focus session whenever you are ready.</p>
        </div>
        <div class="hero-actions">
            <button type="button" class="bronze-btn bronze-btn--amber" data-action="start-focus">
                Start Focus &#9654;
            </button>
        </div>
    `;
    } else {
        const task = toptask.task;
        const linkedEval = task.evaluationId
            ? state.evaluations.find((ev) => ev.id === task.evaluationId)
            : undefined;
        const remainingMinutes = Math.max(
            0,
            task.estimatedMinutes - task.actualMinutes,
        );
        const weightPart = linkedEval
            ? `Weight: ${linkedEval.weight}% <span class="meta-separator">&middot;</span> `
            : "";

        heroInnerHtml = `
            <div class="hero-content">
                <h2 class="heading-hero">${task.title}</h2>
                <p class="meta-text lining-nums">
                    ${weightPart}${remainingMinutes}m Left
                </p>
            </div>
            <div class="hero-actions">
                <button type="button" class="bronze-btn bronze-btn--amber"
                data-action="start-focus" data-task-id="${task.id}">
                    Start Focus &#9654;
                </button>
                <button type="button" class="bronze-btn bronze-btn--ivory"
                data-action="view-details" data-course-id="${task.courseId}">
                    View Details
                </button>
            </div>
        `;
    }
    const activeCount = state.tasks.filter((t) => !t.completed).length;
    const completedCount = state.tasks.filter((t) => t.completed).length;
    const coursesCount = state.courses.length;
    const activeCount = state.tasks.filter((t) => !t.completed).length;
    const completedCount = state.tasks.filter((t) => t.completed).length;
    const statBridge = createStatBridgeSvg();

    container.innerHTML = `
        <div class="dashboard-stack">
            <section class="bronze-frame hero-frame" aria-label="Up next task">
                <div class="glass-pane glass-pane--textured glass-iridescent hero-mat">
                    <div class="hero-tab-row">
                        <span class="hero-tab label-tab">Up Next</span>
                        ${HERO_LEAF_SVG}
                    </div>
                    <div class="parchment-panel hero-body">
                        ${heroInnerHtml}
                    </div>
                </div>
            </section>
            <section class="stats-bridge-row" aria-label="Study summary">
                <button type="button" class="glass-pane glass-pane--textured glass-blue glass-plaque stat-plaque"
                data-stat-nav="courses"
                >
                    <span class="stat-value">${formatStatCount(coursesCount)}</span>
                    <span class="stat-label">Courses</span>
                </button>

                ${statBridge}

                <button type="button" class="glass-pane glass-pane--textured glass-purple glass-plaque stat-plaque"
                data-stat-nav="tasks"
                >
                    <span class="stat-value">${formatStatCount(activeCount)}</span>
                    <span class="stat-label">Active</span>
                </button>

                ${statBridge}
                <button type="button" class="glass-pane glass-pane--textured glass-sage glass-plaque stat-plaque"
                data-stat-nav="tasks"
                >
                    <span class="stat-value">${formatStatCount(completedCount)}</span>
                    <span class="stat-label">Done</span>
                </button>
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
        </div>
    `;
    container
        .querySelector('[data-action="start-focus"]')
        ?.addEventListener("click", () => {
            setView("focus");
        });

    container
        .querySelector('[data-action="view-details"]')
        ?.addEventListener("click", () => {
            setView("courses");
        });

    container
        .querySelectorAll<HTMLButtonElement>("[data-stat-nav]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const target = btn.dataset.statNav;
                if (target === "courses" || target === "tasks") {
                    setView(target);
                }
            });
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
