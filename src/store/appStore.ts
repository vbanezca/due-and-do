import type { AppState, Evaluation, Course, Task } from "../types/models";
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
    state.courses = state.courses.filter((course) => course.id !== courseId);
    state.evaluations = state.evaluations.filter(
        (ev) => ev.courseId !== courseId,
    );
    state.tasks = state.tasks.filter((task) => task.courseId !== courseId);
    state.sessions = state.sessions.filter(
        (session) => session.courseId !== courseId,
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
