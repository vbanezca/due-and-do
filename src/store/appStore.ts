import type { AppState, Course, Task } from "../types/models";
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
        (ev) => ev.courseId !== courseId, );
    state.tasks = state.tasks.filter((task) => task.courseId !== courseId);
    state.sessions = state.sessions.filter((session) => session.courseId !== courseId);
    notify();
}

export function addTask (
    courseId:string,
    title: string,
    dueDate: string,
    estimatedMinutes: number,
    evaluationId?: string
): void {
    const newTask: Task = {
        id:crypto.randomUUID(),
        courseId,
        evaluationId,
        title: title.trim(),
        dueDate,
        estimatedMinutes,
        actualMinutes: 0,
        completed: false,
        createdAt: Date.now()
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