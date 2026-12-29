import type { AppState } from "../types/models";

const STORAGE_KEY = "due-and-do:v1";

export function createEmptyState(): AppState {
    return {
        courses: [],
        evaluations: [],
        tasks: [],
        sessions: [],
        scenarios: [],
    };
}

export function loadState(): AppState {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
        return createEmptyState();
    } else {
        try {
            const parsed = JSON.parse(raw);
            if (
                typeof parsed === "object" &&
                parsed !== null &&
                Array.isArray(parsed.courses) &&
                Array.isArray(parsed.evaluations) &&
                Array.isArray(parsed.tasks) &&
                Array.isArray(parsed.sessions)
            ) {
                //default missing scenarios so older v1 saves still load cleanly
                return {
                    courses: parsed.courses,
                    evaluations: parsed.evaluations,
                    tasks: parsed.tasks,
                    sessions: parsed.sessions,
                    scenarios: Array.isArray(parsed.scenarios)
                        ? parsed.scenarios
                        : [],
                };
            }
            return createEmptyState();
        } catch (error) {
            console.warn(
                "Failed to load state from localStorage, resetting to Empty State",
                error,
            );
            return createEmptyState();
        }
    }
}

export function saveState(state: AppState): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
        console.warn("Failed to save state:", error);
    }
}

export function clearState(): void {
    localStorage.removeItem(STORAGE_KEY);
}
