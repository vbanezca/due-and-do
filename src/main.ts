import "./styles/main.css";
import { createLogoSvg } from "./ui/logoSvg";
import {
    createMainVaultSvg,
    createSidebarArchSvg,
    createSidebarSillSvg,
} from "./ui/stainedGlassSvg";
import { ICONS } from "./ui/icons";
import { subscribe } from "./store/appStore";
import { renderApp, setView, type ViewName } from "./ui/router";
import { getState, replaceState } from "./store/appStore";
import { exportStateToJson, parseImportedState } from "./store/portability";
import { initShortcuts } from "./ui/shortcuts";

const logoSlot = document.querySelector<HTMLDivElement>("#brand-logo-slot");
if (logoSlot) {
    logoSlot.innerHTML = createLogoSvg();
}

const archSlot = document.querySelector<HTMLDivElement>("#sidebar-arch-slot");
if (archSlot) {
    archSlot.innerHTML = createSidebarArchSvg();
}

const sillSlot = document.querySelector<HTMLDivElement>("#sidebar-sill-slot");
if (sillSlot) {
    sillSlot.innerHTML = createSidebarSillSvg();
}

const vaultSlot = document.querySelector<HTMLDivElement>("#main-vault-slot");
if (vaultSlot) {
    vaultSlot.innerHTML = createMainVaultSvg();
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

// backup export & import buttons
const exportBtn =
    document.querySelector<HTMLButtonElement>("#export-backup-btn");
const importBtn =
    document.querySelector<HTMLButtonElement>("#import-backup-btn");
const importInput = document.querySelector<HTMLInputElement>(
    "#import-backup-input",
);

exportBtn?.addEventListener("click", () => {
    exportStateToJson(getState());
});

importBtn?.addEventListener("click", () => {
    importInput?.click();
});

importInput?.addEventListener("change", () => {
    const file = importInput.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
        const text = typeof reader.result === "string" ? reader.result : "";
        const imported = parseImportedState(text);

        if (!imported) {
            window.alert(
                "Invalid backup file. Please choose a valid due & do JSON file.",
            );
            return;
        }

        replaceState(imported);
    };
    reader.readAsText(file);
    importInput.value = "";
});

initShortcuts((view) => {
    setView(view);
});
subscribe(renderApp);
renderApp();
