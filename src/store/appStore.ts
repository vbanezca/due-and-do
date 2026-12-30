import type {
    AppState,
}
import {
    getNextRecurrenceDate,
    wouldCreateCycle,
} from "../engine/taskGraph";

    Course,
    Evaluation,
    GradeScenario,
    RecurrenceRule,
    Subtask,
    Task,
} from "../types/models";

import type {
    AppState,
    Evaluation,
    Course,
    GradeScenario,
    Task,
} from "../types/models";
import { createDemoState } from "./demoData";
import { loadState, saveState } from "./storage";

let state: AppState = loadState();
const listeners: Array<() => void> = [];

export function getState(): AppState {
    return state;
}

export function subscribe(fn: () => void): void {
    listeners.push(fn);
}

function notify(): void {
    saveState(state);
    for (const fn of listeners) {
        fn();
    }
}

export function loadDemoData(): void {
    state = createDemoState();
    notify();
}


export function addCourse(
    code: string,
    name: string,
    color: string,
    targetGrade: number,
): void {
    const newCourse: Course = {
        id: crypto.randomUUID(),
        code: code.trim(),
        name: name.trim(),
        color,
        targetGrade,
        createdAt: Date.now(),
    };
    state.courses.push(newCourse);
    notify();
}

export function deleteCourse(courseId: string): void {
    const removedTaskIds = new Set(
        state.tasks            .filter((task) => task.courseId === courseId)
            .map((task) => task.id),
    );

    state.courses = state.courses.filter((course) => course.id !== courseId);
    state.evaluations = state.evaluations.filter(
        (ev) => ev.courseId !== courseId,
    );
    state.tasks = state.tasks.filter((task) => task.courseId !== courseId);

    for (const task of state.tasks) {
        if (task.blockedByTaskIds) {
            task.blockedByTaskIds = task.blockedByTaskIds.filter(
                (id) => !removedTaskIds.has(id),
            );
        }
    }

    state.sessions = state.sessions.filter(
        (session) => session.courseId !== courseId,
    );
    state.scenarios = state.scenarios.filter(
        (scenario) => scenario.courseId !== courseId,
    );
    notify();
}

export function deleteCourse(courseId: string): void {
    state.courses = state.courses.filter((course) => course.id !== courseId);
    state.evaluations = state.evaluations.filter(
        (ev) => ev.courseId !== courseId,
    );
    state.tasks = state.tasks.filter((task) => task.courseId !== courseId);
    state.sessions = state.sessions.filter(
        (session) => session.courseId !== courseId,
    );
    state.scenarios = state.scenarios.filter(
        (scenario) => scenario.courseId !== courseId,
    );
    notify();
}

export function addTask(
    courseId: string,
    title: string,
    dueDate: string,
    estimatedMinutes: number,
    evaluationId?: string,
): void {
    const newTask: Task = {
        id: crypto.randomUUID(),
        courseId,
        evaluationId,
        title: title.trim(),
        dueDate,
        estimatedMinutes,
        actualMinutes: 0,
        completed: false,
        createdAt: Date.now(),
    };
    state.tasks.push(newTask);
    notify();
}

export function toggleTaskComplete(taskId: string): void {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;

    task.completed = !task.completed;

    // spawn next occurrence when a recurring task is marked complete
    if (task.completed && task.recurrence) {
        const nextDueDate = getNextRecurrenceDate(
            task.dueDate,
            task.recurrence,
        );

        const seriesId = task.parentSeriesId ?? task.id;

        // skip spawning if an active copy for that date already exists
        const alreadyExists = state.tasks.some(
            (item) =>
                (item.parentSeriesId ?? item.id) === seriesId &&
                item.dueDate === nextDueDate &&
                !item.completed,
        );

        if (!alreadyExists) {
            const freshSubtasks: Subtask[] | undefined = task.subtasks                ? task.subtasks.map((sub) => ({
                      id: crypto.randomUUID(),
                      title: sub.title,
                      done: false,
            }))
                : undefined;

            state.tasks.push({
                id: crypto.randomUUID(),
                courseId: task.courseId,
                evaluationId: task.evaluationId,
                title: task.title,
                dueDate: nextDueDate,
                estimatedMinutes: task.estimatedMinutes,
                actualMinutes: 0,
                completed: false,
                createdAt: Date.now(),
                subtasks: freshSubtasks,
                recurrence: { ...task.recurrence },
                parentSeriesId: seriesId,
            });
        }
    }

    notify();
}
}
export function toggleTaskComplete(taskId: string): void {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;
    task.completed = !task.completed;
    notify();
}

// add a new exam, lab, or assignment to a course
export function addEvaluation(
    courseId: string,
    title: string,
    weight: number,
    dueDate: string,
    score?: number,
): void {
    const newEval: Evaluation = {
        id: crypto.randomUUID(),
        courseId,
        title: title.trim(),
        weight,
        dueDate,
        score,
        status: score !== undefined ? "graded" : "upcoming",
    };
    state.evaluations.push(newEval);
    notify();
}

// update or clear the grade for an evaluation
export function updateEvaluationScore(
    evaluationId: string,
    score?: number,
): void {
    const ev = state.evaluations.find((item) => item.id === evaluationId);
    if (!ev) return;
    ev.score = score;
    ev.status = score !== undefined ? "graded" : "upcoming";
    notify();
}

// delete an evaluation and unlink any tasks that pointed to it
export function deleteEvaluation(evaluationId: string): void {
    state.evaluations = state.evaluations.filter(
        (ev) => ev.id !== evaluationId,
    );
    for (const task of state.tasks) {
        if (task.evaluationId === evaluationId) {
            task.evaluationId = undefined;
        }
    }
    notify();
}

// edit an existing task
export function updateTask(
    taskId: string,
    updates: {
        title?: string;
        courseId?: string;
        evaluationId?: string;
        dueDate?: string;
        estimatedMinutes?: number;
        recurrence?: RecurrenceRule;
        blockedByTaskIds?: string[];
    },
): void {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;

    if (updates.title !== undefined) task.title = updates.title.trim();
    if (updates.courseId !== undefined) task.courseId = updates.courseId;
    if ("evaluationId" in updates) task.evaluationId = updates.evaluationId;
    if (updates.dueDate !== undefined) task.dueDate = updates.dueDate;
    if (updates.estimatedMinutes !== undefined) {
        task.estimatedMinutes = updates.estimatedMinutes;
    }
    if ("recurrence" in updates) {
        task.recurrence = updates.recurrence;
    }
    if (updates.blockedByTaskIds !== undefined) {
        task.blockedByTaskIds = [...updates.blockedByTaskIds];
    }

    notify();
}

//delete a task and return it so the ui can offer an undo button
export function deleteTask(taskId: string): Task | null {
    const index = state.tasks.findIndex((item) => item.id === taskId);
    if (index === -1) return null;

    const [removed] = state.tasks.splice(index, 1);

    for (const task of state.tasks) {
        if (task.blockedByTaskIds) {
            task.blockedByTaskIds = task.blockedByTaskIds.filter(
                (id) => id !== taskId,
            );
        }
    }

    notify();
    return removed;
}
}
// edit an existing task
export function updateTask(
    taskId: string,
    updates: {
        title?: string;
        courseId?: string;
        evaluationId?: string;
        dueDate?: string;
        estimatedMinutes?: number;
    },
): void {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;

    if (updates.title !== undefined) task.title = updates.title.trim();
    if (updates.courseId !== undefined) task.courseId = updates.courseId;
    if ("evaluationId" in updates) task.evaluationId = updates.evaluationId;
    if (updates.dueDate !== undefined) task.dueDate = updates.dueDate;
    if (updates.estimatedMinutes !== undefined) {
        task.estimatedMinutes = updates.estimatedMinutes;
    }

    notify();
}

//delete a task and return it so the ui can offer an undo button
export function deleteTask(taskId: string): Task | null {
    const index = state.tasks.findIndex((item) => item.id === taskId);
    if (index === -1) return null;

    const [removed] = state.tasks.splice(index, 1);
    notify();
    return removed;
}

// put a deleted task back if the user clicks undo
export function restoreTask(task: Task): void {
    const exists = state.tasks.some((item) => item.id === task.id);
    if (exists) return;

    state.tasks.push(task);
    notify();
}

// save a finished focus session and add the minutes to the task
export function recordFocusSession(
    taskId: string,
    durationMinutes: number,
    goalNote: string,
    interruptions: number,
): void {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;

    task.actualMinutes += durationMinutes;
    const endedAt = Date.now();
    const startedAt = endedAt - durationMinutes * 60 * 1000;

    state.sessions.push({
        id: crypto.randomUUID(),
        courseId: task.courseId,
        taskId: task.id,
        goalNote: goalNote.trim(),
        plannedMinutes: durationMinutes,
        actualMinutes: durationMinutes,
        startedAt,
        endedAt,
        interruptions,
    });

    notify();
}

// replace the whole state when importing a json backup
export function replaceState(nextState: AppState): void {
    state = nextState;
    notify();
}

// save a named what-if snapshot for a course
export function saveScenario(
    courseId: string,
    name: string,
    hypotheticalScores: Record<string, number>,
): GradeScenario | null {
    const trimmed = name.trim();
    if (!trimmed) return null;

    const scenario: GradeScenario = {
        id: crypto.randomUUID(),
        courseId,
        name: trimmed,
        hypotheticalScores: { ...hypotheticalScores },
        createdAt: Date.now(),
    };
    state.scenarios.push(scenario);
    notify();
    return scenario;
}

export function deleteScenario(scenarioId: string): void {
    state.scenarios = state.scenarios.filter(
        (scenario) => scenario.id !== scenarioId,
    );
    notify();
}

export function getCourseScenarios(courseId: string): GradeScenario[] {
    return state.scenarios.filter((scenario) => scenario.courseId === courseId);
}
export function addSubtask(taskId: string, title: string): void {
    const trimmed = title.trim();
    if (!trimmed) return;

    const task = state.tasks.find((item) => item.id === taskId);
    if (!task) return;

    if (!task.subtasks) {
        task.subtasks = [];
}
    task.subtasks.push({
        id: crypto.randomUUID(),
        title: trimmed,
        done: false,
    });
    notify();
}

export function toggleSubtask(taskId: string, subtaskId: string): void {
    const task = state.tasks.find((item) => item.id === taskId);
    const sub = task?.subtasks?.find((item) => item.id === subtaskId);
    if (!sub) return;

    sub.done = !sub.done;
    notify();
}

export function deleteSubtask(taskId: string, subtaskId: string): void {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task || !task.subtasks) return;

    task.subtasks = task.subtasks.filter((item) => item.id !== subtaskId);
    notify();
}

export function addTaskBlocker(taskId: string, blockerId: string): boolean {
    const task = state.tasks.find((item) => item.id === taskId);
    const blocker = state.tasks.find((item) => item.id === blockerId);
    if (!task || !blocker) return false;

    if (wouldCreateCycle(state.tasks, taskId, blockerId)) return false;

    if (!task.blockedByTaskIds) {
        task.blockedByTaskIds = [];
    }
    if (task.blockedByTaskIds.includes(blockerId)) return false;

    task.blockedByTaskIds.push(blockerId);
    notify();
    return true;
}


export function removeTaskBlocker(taskId: string, blockerId: string): void {
    const task = state.tasks.find((item) => item.id === taskId);
    if (!task || !task.blockedByTaskIds) return;

    task.blockedByTaskIds = task.blockedByTaskIds.filter(
        (id) => id !== blockerId,
    );
    notify();
}
)}}

