export type AppView = "dashboard" | "courses" | "tasks" | "focus";

// check if the user is currently typing in a form field
function isTyping(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target.isContentEditable
    );
}

export function initShortcuts(onNavigate: (view: AppView) => void): void {
    window.addEventListener("keydown", (event) => {
        // ignore shortcuts if holding ctrl/cmd/alt or typing
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (isTyping(event.target)) return;

        // dont trigger navigation while a modal dialog is open
        if (document.querySelector("dialog[open]")) return;

        const key = event.key.toLowerCase();

        if (key === "1") {
            onNavigate("dashboard");
        } else if (key === "2") {
            onNavigate("courses");
        } else if (key === "3") {
            onNavigate("tasks");
        } else if (key === "4") {
            onNavigate("focus");
        } else if (key === "/") {
            event.preventDefault();
            onNavigate("tasks");
            const search = document.querySelector<HTMLInputElement>(
                "#tasks-search-input",
            );
            search?.focus();
        } else if (key === "n") {
            event.preventDefault();
            onNavigate("tasks");
            const titleInput =
                document.querySelector<HTMLInputElement>("#task-title");
            titleInput?.focus();
        }
    });
}
