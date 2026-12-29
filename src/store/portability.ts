import type { AppState } from "../types/models";

// download current app state as a .json backup file
export function exportStateToJson(state: AppState): void {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const today = new Date().toISOString().slice(0, 10);
    const link = document.createElement("a");
    link.href = url;
    link.download = `due-and-do-backup-${today}.json`;
    link.click();

    URL.revokeObjectURL(url);
}

// check that an imported json file actually has the 4 expected arrays
export function parseImportedState(rawText: string): AppState | null {
    try {
        const data = JSON.parse(rawText);
        if (!data || typeof data !== "object") return null;

        const valid =
            Array.isArray(data.courses) &&
            Array.isArray(data.evaluations) &&
            Array.isArray(data.tasks) &&
            Array.isArray(data.sessions);

        if (!valid) return null;

        return {
            courses: data.courses,
            evaluations: data.evaluations,
            tasks: data.tasks,
            sessions: data.sessions,
            scenarios: Array.isArray(data.scenarios) ? data.scenarios : [],
        };
    } catch {
        return null;
    }
}
