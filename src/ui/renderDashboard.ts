import { getState, loadDemoData, toggleTaskComplete } from "../store/appStore";
import { rankTasksByROI } from "../engine/priorityEngine";
import { simulateCourseGrade } from "../engine/simulator";
import { getSubtaskProgress } from "../engine/taskGraph";

import { setView } from "./router";
import { createStatBridgeSvg } from "./stainedGlassSvg";
import { resolveCourseColor } from "../constants/courseColors";
import { ICONS } from "./icons";
import { selectFocusTask } from "./renderFocus";
import { selectSimulatorCourse } from "./renderSimulator";
import { escapeHtml } from "./escapeHtml";

function formatStatCount(count: number): string {
    return String(count).padStart(2, "0");
}

function formatShortPct(value: number): string {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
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
        <section class="bronze-frame empty-frame" aria-label="Welcome to due and do">
            <div class="glass-pane glass-pane--textured glass-iridescent empty-mat">
                <div class="parchment-panel empty-body">
                    <h2 class="empty-state__title">Welcome to due &amp; do</h2>
                    <p class="empty-state__copy">
                        No courses yet. Load a sample semester to explore your study plan, 
                        weighted grades, and focus dashboard right away.
                    </p>
                    <button
                        type="button"
                        id="load-demo-btn"
                        class="bronze-btn bronze-btn--amber"
                    >
                        Load Demo Semester
                    </button>
                </div>
            </div>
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
        const stepsPart =

                <h2 class="heading-hero">${escapeHtml(task.title)}</h2>
                </p>
                ? ` <span class="meta-separator">&middot;</span> ${subProgress.done}/${subProgress.total} `        const weightPart = linkedEval            ? `Weight: ${linkedEval.weight}% <span class="meta-separator">&middot;</span> `
            : "";
        const subProgress = getSubtaskProgress(task);
            subProgress.total > 0
steps`
                <p class="meta-text lining-nums">
            </div>
 : "";
        heroInnerHtml = `
            <div class="hero-content">
                    ${weightPart}${remainingMinutes}m Left${stepsPart}
               `)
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
    const coursesCount = state.courses.length;
    const activeCount = state.tasks.filter((t) => !t.completed).length;
    const completedCount = state.tasks.filter((t) => t.completed).length;
    const statBridge = createStatBridgeSvg();
    const completedTasks = state.tasks.filter((t) => t.completed).slice(0, 2);
    const checklistTasks = [
        ...nextTasks.map((item) => item.task),
        ...completedTasks,
    ];

    const checklistRowsHtml =
        checklistTasks.length === 0
            ? `<li class="checklist-empty-msg meta-text">No extra tasks queued right now.</li>`
            : checklistTasks
                  .map((task) => {
                      const course = state.courses.find(
                          (c) => c.id === task.courseId,
                      );
                      const courseLabel = course ? course.name : "General";
                      const courseColor = resolveCourseColor(
                          course?.color ?? "",
                      );

                      const actionBtnHtml = task.completed
                          ? `
                <button
                    type="button"
                    class="bronze-btn bronze-btn--sage bronze-btn--compact"
                    data-action="toggle-task"
                    data-task-id="${task.id}"
                    title="Mark as active again"
                >
                    Done &#10003;
                </button>
                `
                          : `
                <button
                    type="button"
                    class="bronze-btn bronze-btn--amber bronze-btn--compact"
                    data-action="focus-task"
                    data-task-id="${task.id}"
                >
                    Focus &#9654;
                </button>
                `;

                      return `
                <li class="checklist-row ${task.completed ? "checklist-row--done" : ""}">
                <label class="checklist-row__left">
                    <input
                    type="checkbox"
                    class="bronze-checkbox task-checkbox"
                    data-task-id="${task.id}"
                    ${task.completed ? "checked" : ""}
                    />
                    <span class="task-title text-truncate ${task.completed ? "task-title--completed" : ""}">
                    ${escapeHtml(task.title)}
                    </span>
                </label>

                <div class="checklist-row__right">
                    <span
                    class="glass-pane glass-pill checklist-course-pill"
                    data-course-color="${courseColor}"
                    title="${escapeHtml(courseLabel)}"
                    >
                    ${escapeHtml(courseLabel)}
                    </span>
                    ${actionBtnHtml}
                </div>
                </li>
            `;
                  })
                  .join("");

    const atRiskCourses = state.courses
        .map((course) => {
            const courseEvals = state.evaluations.filter(
                (ev) => ev.courseId === course.id,
            );
            if (courseEvals.length === 0) return null;

            const sim = simulateCourseGrade(courseEvals, course.targetGrade);
            if (
                sim.feasibility !== "stretch" &&
                sim.feasibility !== "impossible"
            ) {
                return null;
            }
            return { course, sim };
        })
        .filter((item) => item !== null);

    const riskCalloutHtml =
        atRiskCourses.length === 0
            ? ""
            : `
            <section class="bronze-frame risk-frame" aria-label="Grade target alerts">
                <div class="parchment-panel risk-panel">
                    <header class="risk-header">
                        <h3 class="heading-panel">Grade Target Watch</h3>
                    </header>
                    <ul class="risk-list">
                        ${atRiskCourses
                            .map(({ course, sim }) => {
                                const color = resolveCourseColor(course.color);
                                const isImpossible =
                                    sim.feasibility === "impossible";
                                const statusLabel = isImpossible
                                    ? "Impossible"
                                    : "Stretch";

                                const note = isImpossible
                                    ? sim.remainingWeight === 0
                                        ? `Final ${formatShortPct(sim.projectedGrade ?? 0)} vs ${course.targetGrade}% target`
                                        : `Max possible: ${formatShortPct(sim.maxPossibleGrade)} vs ${course.targetGrade}% target`
                                    : `Needs ${formatShortPct(sim.requiredRemainingScore ?? 0)} avg on remaining ${sim.remainingWeight}%`;

                                return `
                                    <li class="risk-row">
                                        <div class="risk-row__info">
                                            <span
                                                class="glass-pane glass-pill"
                                                data-course-color="${color}"
                                            >
                                                ${escapeHtml(course.code)}
                                            </span>
                                            <span class="risk-status risk-status--${sim.feasibility}">
                                                ${statusLabel}
                                            </span>
                                            <span class="meta-text lining-nums">
                                                ${note}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            class="bronze-btn bronze-btn--ivory bronze-btn--compact"
                                            data-action="simulate-course"
                                            data-course-id="${course.id}"
                                        >
                                            Simulate
                                        </button>
                                    </li>
                                `;
                            })
                            .join("")}
                    </ul>
                </div>
            </section>
        `;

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

            ${riskCalloutHtml}

            <section class="bronze-frame checklist-frame" aria-label="Tasks checklist">
                <div class="parchment-panel checklist-panel">
                    <header class="parchment-header">
                        <span class="checklist-header__icon">${ICONS.checklist}</span>
                        <h2 class="heading-panel">Tasks Checklist</h2>
                    </header>
                    <ul class="checklist-list">
                        ${checklistRowsHtml}
                    </ul>
                </div>
            </section>
        </div>
    `;
    const startFocusBtn = container.querySelector<HTMLButtonElement>(
        '[data-action="start-focus"]',
    );
    startFocusBtn?.addEventListener("click", () => {
        const taskId = startFocusBtn.dataset.taskId;
        if (taskId) {
            selectFocusTask(taskId);
        }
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
        .querySelectorAll<HTMLButtonElement>('[data-action="focus-task"]')
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const taskId = btn.dataset.taskId;
                if (taskId) {
                    selectFocusTask(taskId);
                }
                setView("focus");
            });
        });

    container
        .querySelectorAll<HTMLButtonElement>('[data-action="toggle-task"]')
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const taskId = btn.dataset.taskId;
                if (taskId) {
                    toggleTaskComplete(taskId);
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
    container
        .querySelectorAll<HTMLButtonElement>('[data-action="simulate-course"]')
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const courseId = btn.dataset.courseId;
                if (!courseId) return;
                selectSimulatorCourse(courseId);
                setView("simulator");
            });
        });
}
