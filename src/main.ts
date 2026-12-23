import "./styles/main.css";
import { createLogoSvg } from "./ui/logoSvg";
import { createSidebarArchSvg } from "./ui/stainedGlassSvg";
import { ICONS } from "./ui/icons";
import { subscribe } from "./store/appStore";
import { renderApp, setView, type ViewName } from "./ui/router";

const logoSlot = document.querySelector<HTMLDivElement>("#brand-logo-slot");
if (logoSlot) {
    logoSlot.innerHTML = createLogoSvg();
}

const archSlot = document.querySelector<HTMLDivElement>("#sidebar-arch-slot");
if (archSlot) {
    archSlot.innerHTML = createSidebarArchSvg();
}

type NavIconKey = keyof typeof ICONS;

document.querySelectorAll<HTMLElement>("[data-icon]").forEach((slot) => {
    const key = slot.dataset.icon as NavIconKey | undefined;
    if (key && key in ICONS) slot.innerHTML = ICONS[key];
});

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
