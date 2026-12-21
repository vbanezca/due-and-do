import { getState } from "../store/appStore";

let timerInterval: number | null = null;
let targetEndTime: number | null = null;
let remainingSeconds = 25 * 60;
let isRunning = false;
let interruptions = 0;
let selectedTaskId = "";
let goalNote = "";
const DEFAULT_TITLE = "due & do";

function formatTime(totalSeconds: number): string {
    const safeSeconds = Math.max(0, totalSeconds);
    const minutes = Math.floor(safeSeconds / 60);
    const seconds = safeSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function clearTimerLoop(): void {
    if (timerInterval !== null) {
        window.clearInterval(timerInterval);
        timerInterval = null;
    }
}

export function renderFocus(container: HTMLElement): void {
    const state = getState();
    const activeTasks = state.tasks.filter((task) => !task.completed);

    if (!selectedTaskId && activeTasks.length > 0) {
        selectedTaskId = activeTasks[0].id;
    }

    const activeTask = activeTasks.find((t) => t.id === selectedTaskId);

    container.innerHTML = `
        <section class="card focus-card">
            <h2>Focus Timer</h2>

            ${
                activeTasks.length === 0
                    ? `<p>No active tasks available. Add a task or load the demo semester on the Dashboard first.</p>`
                    : `
                        <div class="grid-2">
                            <label>
                                <span>Task</span>
                                <select id="focus-task-select" class="input" ${isRunning ? "disabled" : ""}>
                                    ${activeTasks
                                        .map((task) => {
                                            const course = state.courses.find(
                                                (c) => c.id === task.courseId,
                                            );
                                            const code = course
                                                ? course.code
                                                : "COURSE";
                                            const isSelected =
                                                task.id === selectedTaskId
                                                    ? "selected"
                                                    : "";
                                            return `<option value="${task.id}" ${isSelected}>${code} — ${task.title}</option>`;
                                        })
                                        .join("")}
                                </select>
                            </label>

                            <label>
                                <span>Session Goal</span>
                                <input
                                    type="text"
                                    id="focus-goal-input"
                                    class="input"
                                    placeholder="What will you finish in this block?"
                                    value="${goalNote}"
                                    ${isRunning ? "disabled" : ""}
                                />
                            </label>
                        </div>

                        <div class="timer-display" id="timer-display">
                            ${formatTime(remainingSeconds)}
                        </div>

                        <p class="focus-meta">
                            Interruptions: <strong id="interruption-count">${interruptions}</strong>
                        </p>

                        <div class="focus-controls">
                            <button id="focus-toggle-btn" class="btn btn-primary">
                                ${isRunning ? "Pause" : "Start Focus"}
                            </button>
                            <button id="focus-reset-btn" class="btn">
                                Reset
                            </button>
                            <button id="focus-distraction-btn" class="btn" ${!isRunning ? "disabled" : ""}>
                                +1 Distraction
                            </button>
                        </div>
                    `
            }
        </section>
    `;

    if (activeTasks.length === 0) {
        return;
    }

    const displayEl = container.querySelector<HTMLElement>("#timer-display");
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
        const formatted = formatTime(remainingSeconds);
        if (displayEl) {
            displayEl.textContent = formatted;
        }
        if (isRunning && activeTask) {
            document.title = `${formatted} · ${activeTask.title} — ${DEFAULT_TITLE}`;
        } else {
            document.title = DEFAULT_TITLE;
        }
    };

    const startTick = (): void => {
        clearTimerLoop();
        timerInterval = window.setInterval(() => {
            if (targetEndTime === null) {
                return;
            }
            const msLeft = targetEndTime - Date.now();
            remainingSeconds = Math.max(0, Math.ceil(msLeft / 1000));
            updateUI();

            if (remainingSeconds === 0) {
                clearTimerLoop();
                isRunning = false;
                targetEndTime = null;
                document.title = `Done! — ${DEFAULT_TITLE}`;
                renderFocus(container);
            }
        }, 250);
    };

    taskSelect?.addEventListener("change", () => {
        selectedTaskId = taskSelect.value;
    });

    goalInput?.addEventListener("input", () => {
        goalNote = goalInput.value;
    });

    toggleBtn?.addEventListener("click", () => {
        if (isRunning) {
            isRunning = false;
            clearTimerLoop();
            if (targetEndTime !== null) {
                remainingSeconds = Math.max(
                    0,
                    Math.ceil((targetEndTime - Date.now()) / 1000),
                );
            }
            targetEndTime = null;
        } else {
            isRunning = true;
            if (remainingSeconds === 0) {
                remainingSeconds = 25 * 60;
            }
            targetEndTime = Date.now() + remainingSeconds * 1000;
            startTick();
        }
        renderFocus(container);
    });

    resetBtn?.addEventListener("click", () => {
        isRunning = false;
        clearTimerLoop();
        targetEndTime = null;
        remainingSeconds = 25 * 60;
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

    if (isRunning) {
        updateUI();
        startTick();
    }
}
