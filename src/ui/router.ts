import { renderDashboard } from "./renderDashboard";

export type ViewName = "dashboard" | "courses" | "courses" | "tasks" | "focus";

let currentView: ViewName = "dashboard";

export function renderApp(): void {
    const container = document.getElementById("app-content");
    if (!container) return;

    switch (currentView) {
        case "dashboard":
            renderDashboard(container);
            break;
        case "tasks":
            container.innerHTML = `<section class="card"><h2>Tasks</h2><p>Coming next!</p></section>`;
            break;
        case "courses":
            container.innerHTML = `<section class="card"><h2>Courses</h2><p>Coming next!</p></section>`;
            break;
        case "focus":
            container.innerHTML = `<section class="card"><h2>Focus</h2><p>Coming next!</p></section>`;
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
