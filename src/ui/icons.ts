import bookOpen from "lucide-static/icons/book-open.svg?raw";
import squareCheck from "lucide-static/icons/square-check.svg?raw";
import timer from "lucide-static/icons/timer.svg?raw";
import clipboardCheck from "lucide-static/icons/clipboard-check.svg?raw";
import gauge from "lucide-static/icons/gauge.svg?raw";
import barChart3 from "lucide-static/icons/bar-chart-3.svg?raw";

//this function incorporates in the svg lucide provides our css class and aria-hidden true"
function styleIcon(svg: string, className = "ui-icon"): string {
    return svg.replace("<svg", `<svg class=${className} aria-hidden="true"`);
}

export const ICONS = {
    courses: styleIcon(bookOpen),
    tasks: styleIcon(squareCheck),
    focus: styleIcon(timer),
    simulator: styleIcon(gauge),
    analytics: styleIcon(barChart3),
    checklist: styleIcon(clipboardCheck),
} as const;
