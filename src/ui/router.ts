import { renderDashboard } from "./renderDashboard";
import { renderCourses } from "./renderCourse";
import { renderTasks } from "./renderTasks";
import { renderFocus } from "./renderFocus";
import { renderSimulator } from "./renderSimulator";
import { renderAnalytics } from "./renderAnalytics";

export type ViewName =
    | "dashboard"
    | "courses"
    | "tasks"
    | "focus"
    | "simulator"
    | "analytics";

let currentView: ViewName = "dashboard";

export function renderApp(): void {
    const container = document.getElementById("app-content");
    if (!container) return;

    switch (currentView) {
        case "dashboard":
            renderDashboard(container);
            break;
        case "tasks":
            renderTasks(container);
            break;
        case "courses":
            renderCourses(container);
            break;
        case "focus":
            renderFocus(container);
            break;
        case "simulator":
            renderSimulator(container);
            break;
        case "analytics":
            renderAnalytics(container);
            break;
    }
}

export function setView(view: ViewName): void {
    currentView = view;
    document.querySelectorAll<HTMLElement>("[data-view]").forEach((btn) => {
        const isActive = btn.dataset.view === view;
        btn.classList.toggle("active", isActive);
    });

    renderApp();
}
