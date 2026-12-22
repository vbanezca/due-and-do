import "./styles/main.css";
import { subscribe } from "./store/appStore";
import { renderApp, setView, type ViewName } from "./ui/router";

document.querySelectorAll<HTMLElement>("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
        const view = btn.dataset.view as ViewName | undefined;
        if (view) {
            setView(view);
        }
    });
});
subscribe(renderApp);
renderApp();
