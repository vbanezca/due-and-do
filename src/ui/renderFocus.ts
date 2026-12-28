import { getState, loadDemoData, recordFocusSession } from "../store/appStore";
import { FocusTimer, formatTime } from "../engine/focusTimer";
import { playFocusChime } from "../engine/soundChime";
import { escapeHtml } from "./escapeHtml";

let timerInterval: number | null = null;
let selectedMinutes = 25;
let timer = new FocusTimer(selectedMinutes);
let sessionSaved = false;
let interruptions = 0;
let selectedTaskId = "";
let goalNote = "";
const DEFAULT_TITLE = "due & do";

const RING_RADIUS = 88;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function clearTimerLoop(): void {
    if (timerInterval !== null) {
        window.clearInterval(timerInterval);
        timerInterval = null;
    }
}

export function selectFocusTask(taskId: string): void {
    selectedTaskId = taskId;
}

export function renderFocus(container: HTMLElement): void {
    const state = getState();
    const activeTasks = state.tasks.filter((task) => !task.completed);

    if (
        activeTasks.length > 0 &&
        !activeTasks.some((t) => t.id === selectedTaskId)
    ) {
        selectedTaskId = activeTasks[0].id;
    }

    const activeTask = activeTasks.find((t) => t.id === selectedTaskId);

    const snap = timer.getSnapshot();
    const progress =
        snap.durationMs > 0 ? 1 - snap.remainingMs / snap.durationMs : 0;
    const dashOffset = RING_CIRCUMFERENCE * (1 - progress);

    const recentSessionsHtml =
        state.sessions.length === 0
            ? `<li class="meta-text">No completed focus sessions yet.</li>`
            : [...state.sessions]
                  .slice(-5)
                  .reverse()
                  .map((s) => {
                      const task = state.tasks.find((t) => t.id === s.taskId);
                      const title = task ? task.title : "Study session";
                      return `
                        <li class="focus-log-item">
                            <span><strong>${escapeHtml(title)}</strong>${s.goalNote ? ` - ${escapeHtml(s.goalNote)}` : ""}</span>
                            <span class="meta-text lining-nums">
                                ${s.actualMinutes}m &middot; ${s.interruptions} int.
                            </span>
                        </li>
                    `;
                  })
                  .join("");

    container.innerHTML = `
        <div class="focus-view">
            <section class="bronze-frame">
                <div class="parchment-panel focus-panel">
                    <header class="focus-header">
                        <h2 class="heading-panel">Focus Timer</h2>
                        <div class="focus-presets">
                            ${[15, 25, 50]
                                .map(
                                    (mins) => `
                                <button
                                    type="button"
                                    class="tasks-tab ${selectedMinutes === mins ? "is-active" : ""}"
                                    data-preset-mins="${mins}"
                                    ${snap.running ? "disabled" : ""}
                                >
                                    ${mins}m
                                </button>
                            `,
                                )
                                .join("")}
                        </div>
                    </header>

                    ${
                        activeTasks.length === 0
                            ? `
                            <p>No active tasks available. Add a task or load the demo semester first.</p>
                            <button type="button" id="focus-load-demo" class="bronze-btn bronze-btn--amber">
                                Load Demo Semester
                            </button>
                            `
                            : `
                                <div class="focus-setup">
                                    <label class="eval-field">
                                        <span>Task</span>
                                        <select id="focus-task-select" class="input" ${snap.running ? "disabled" : ""}>
                                            ${activeTasks
                                                .map((task) => {
                                                    const course =
                                                        state.courses.find(
                                                            (c) =>
                                                                c.id ===
                                                                task.courseId,
                                                        );
                                                    const code = course
                                                        ? course.code
                                                        : "COURSE";
                                                    const isSelected =
                                                        task.id ===
                                                        selectedTaskId
                                                            ? "selected"
                                                            : "";
                                                    return `<option value="${task.id}" ${isSelected}>${escapeHtml(code)} — ${escapeHtml(task.title)}</option>`;
                                                })
                                                .join("")}
                                        </select>
                                    </label>

                                    <label class="eval-field">
                                        <span>Session Goal</span>
                                        <input
                                            type="text"
                                            id="focus-goal-input"
                                            class="input"
                                            placeholder="What will you finish in this block?"
                                            value="${escapeHtml(goalNote)}"
                                            ${snap.running ? "disabled" : ""}
                                        />
                                    </label>
                                </div>

                                <div class="focus-ring-wrap">
                                    <svg class="focus-ring" viewBox="0 0 210 210" aria-hidden="true">
                                        <circle class="focus-ring__track" cx="105" cy="105" r="${RING_RADIUS}" />
                                        <circle
                                            id="focus-ring-progress"
                                            class="focus-ring__fill"
                                            cx="105"
                                            cy="105"
                                            r="${RING_RADIUS}"
                                            stroke-dasharray="${RING_CIRCUMFERENCE}"
                                            stroke-dashoffset="${dashOffset}"
                                        />
                                    </svg>
                                    <div class="focus-time-readout lining-nums" id="timer-display">
                                        ${formatTime(snap.remainingMs)}
                                    </div>
                                </div>

                                <div class="focus-controls">
                                    <button id="focus-toggle-btn" class="bronze-btn bronze-btn--amber">
                                        ${snap.running ? "Pause" : snap.finished ? "Restart" : "Start Focus"}
                                    </button>
                                    <button id="focus-reset-btn" class="bronze-btn bronze-btn--ivory">
                                        Reset
                                    </button>
                                    <button id="focus-distraction-btn" class="bronze-btn bronze-btn--ivory" ${!snap.running ? "disabled" : ""}>
                                        +1 Distraction &middot; <span id="interruption-count" class="lining-nums">${interruptions}</span>
                                    </button>
                                </div>
                            `
                    }
                </div>
            </section>

            <section class="bronze-frame">
                <div class="parchment-panel focus-log-panel">
                    <h3 class="heading-panel">Recent Sessions</h3>
                    <ul class="focus-log-list">
                        ${recentSessionsHtml}
                    </ul>
                </div>
            </section>
        </div>
    `;

    if (activeTasks.length === 0) {
        container
            .querySelector("#focus-load-demo")
            ?.addEventListener("click", () => loadDemoData());
        return;
    }

    const displayEl = container.querySelector<HTMLElement>("#timer-display");
    const ringEl = container.querySelector<SVGCircleElement>(
        "#focus-ring-progress",
    );
    const taskSelect =
        container.querySelector<HTMLSelectElement>("#focus-task-select");
    const goalInput =
        container.querySelector<HTMLInputElement>("#focus-goal-input");
    const toggleBtn =
        container.querySelector<HTMLButtonElement>("#focus-toggle-btn");
    const resetBtn =
        container.querySelector<HTMLButtonElement>("#focus-reset-btn");
    const distractionBtn = container.querySelector<HTMLButtonElement>(
        "#focus-distraction-btn",
    );
    const interruptionEl = container.querySelector<HTMLElement>(
        "#interruption-count",
    );

    const updateUI = (): void => {
        const current = timer.getSnapshot();
        const formatted = formatTime(current.remainingMs);

        if (displayEl) {
            displayEl.textContent = formatted;
        }
        if (ringEl && current.durationMs > 0) {
            const pct = 1 - current.remainingMs / current.durationMs;
            ringEl.style.strokeDashoffset = String(
                RING_CIRCUMFERENCE * (1 - pct),
            );
        }
        if (current.running && activeTask) {
            document.title = `${formatted} · ${activeTask.title} — ${DEFAULT_TITLE}`;
        } else {
            document.title = DEFAULT_TITLE;
        }
    };

    const startTick = (): void => {
        clearTimerLoop();
        timerInterval = window.setInterval(() => {
            const current = timer.getSnapshot();
            updateUI();

            if (current.finished && !sessionSaved) {
                sessionSaved = true;
                clearTimerLoop();
                document.title = `Done! — ${DEFAULT_TITLE}`;
                playFocusChime();
                recordFocusSession(
                    selectedTaskId,
                    selectedMinutes,
                    goalNote,
                    interruptions,
                );
            }
        }, 250);
    };

    // 15m / 25m / 50m preset buttons
    container
        .querySelectorAll<HTMLButtonElement>("[data-preset-mins]")
        .forEach((btn) => {
            btn.addEventListener("click", () => {
                const mins = Number(btn.dataset.presetMins);
                if (Number.isNaN(mins)) return;
                clearTimerLoop();
                selectedMinutes = mins;
                sessionSaved = false;
                timer.reset(mins);
                document.title = DEFAULT_TITLE;
                renderFocus(container);
            });
        });

    taskSelect?.addEventListener("change", () => {
        selectedTaskId = taskSelect.value;
    });

    goalInput?.addEventListener("input", () => {
        goalNote = goalInput.value;
    });

    toggleBtn?.addEventListener("click", () => {
        const current = timer.getSnapshot();
        if (current.running) {
            timer.pause();
            clearTimerLoop();
            document.title = DEFAULT_TITLE;
        } else {
            if (current.finished) {
                timer.reset(selectedMinutes);
                sessionSaved = false;
                interruptions = 0;
            }
            timer.start();
            startTick();
        }
        renderFocus(container);
    });

    resetBtn?.addEventListener("click", () => {
        clearTimerLoop();
        timer.reset(selectedMinutes);
        sessionSaved = false;
        interruptions = 0;
        document.title = DEFAULT_TITLE;
        renderFocus(container);
    });

    distractionBtn?.addEventListener("click", () => {
        interruptions += 1;
        if (interruptionEl) {
            interruptionEl.textContent = String(interruptions);
        }
    });

    if (snap.running) {
        updateUI();
        startTick();
    }
}
