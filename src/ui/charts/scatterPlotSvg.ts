import type { HoursVsGradePoint } from "../../engine/telemetry";
import { resolveCourseColor } from "../../constants/courseColors";
import { escapeHtml } from "../escapeHtml";

const WIDTH = 520;
const HEIGHT = 280;
const PAD_LEFT = 46;
const PAD_RIGHT = 20;
const PAD_TOP = 22;
const PAD_BOTTOM = 40;
const PLOT_W = WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_H = HEIGHT - PAD_TOP - PAD_BOTTOM;

export function renderScatterPlotSvg(points: HoursVsGradePoint[]): string {
    const graded = points.filter((p) => p.currentGrade !== null);

    if (graded.length === 0) {
        return `
            <svg
                class="analytics-svg scatter-svg"
                viewBox="0 0 ${WIDTH} ${HEIGHT}"
                role="img"
                aria-label="Study hours versus current grade scatter plot, no graded courses yet"
            >
                <rect class="chart-empty-box" x="${PAD_LEFT}" y="${PAD_TOP}" width="${PLOT_W}" height="${PLOT_H}" rx="10" />
                <text class="chart-empty-text" x="${WIDTH / 2}" y="${HEIGHT / 2}" text-anchor="middle">
                    Add at least one graded evaluation to plot hours vs. grade.
                </text>
            </svg>
        `;
    }

    const minGradeData = Math.min(...graded.map((p) => p.currentGrade ?? 100));
    const yMin = minGradeData >= 55 ? 50 : 0;
    const yMax = 100;

    const maxHoursData = Math.max(2, ...graded.map((p) => p.studyHours));
    const xMax = Math.ceil(maxHoursData * 1.15);

    const avgHours =
        graded.reduce((sum, p) => sum + p.studyHours, 0) / graded.length;
    const gradeThreshold = 80;

    const xForHours = (h: number): number =>
        PAD_LEFT + (Math.min(xMax, Math.max(0, h)) / xMax) * PLOT_W;
    const yForGrade = (g: number): number =>
        PAD_TOP +
        PLOT_H -
        ((Math.min(yMax, Math.max(yMin, g)) - yMin) / (yMax - yMin)) * PLOT_H;

    const splitX = xForHours(avgHours);
    const splitY = yForGrade(gradeThreshold);

    const quadrantsHtml = `
        <rect class="quadrant-zone quadrant-zone--light" x="${PAD_LEFT}" y="${PAD_TOP}" width="${Math.max(0, splitX - PAD_LEFT).toFixed(1)}" height="${Math.max(0, splitY - PAD_TOP).toFixed(1)}" />
        <rect class="quadrant-zone quadrant-zone--high" x="${splitX.toFixed(1)}" y="${PAD_TOP}" width="${Math.max(0, PAD_LEFT + PLOT_W - splitX).toFixed(1)}" height="${Math.max(0, splitY - PAD_TOP).toFixed(1)}" />
        <rect class="quadrant-zone quadrant-zone--focus" x="${PAD_LEFT}" y="${splitY.toFixed(1)}" width="${Math.max(0, splitX - PAD_LEFT).toFixed(1)}" height="${Math.max(0, PAD_TOP + PLOT_H - splitY).toFixed(1)}" />
        <rect class="quadrant-zone quadrant-zone--heavy" x="${splitX.toFixed(1)}" y="${splitY.toFixed(1)}" width="${Math.max(0, PAD_LEFT + PLOT_W - splitX).toFixed(1)}" height="${Math.max(0, PAD_TOP + PLOT_H - splitY).toFixed(1)}" />

        <line class="chart-divider-line" x1="${splitX.toFixed(1)}" y1="${PAD_TOP}" x2="${splitX.toFixed(1)}" y2="${PAD_TOP + PLOT_H}" />
        <line class="chart-divider-line" x1="${PAD_LEFT}" y1="${splitY.toFixed(1)}" x2="${PAD_LEFT + PLOT_W}" y2="${splitY.toFixed(1)}" />

        <text class="quadrant-label" x="${PAD_LEFT + 6}" y="${PAD_TOP + 14}">Light &amp; Strong</text>
        <text class="quadrant-label" x="${PAD_LEFT + PLOT_W - 6}" y="${PAD_TOP + 14}" text-anchor="end">High Efficiency</text>
        <text class="quadrant-label" x="${PAD_LEFT + 6}" y="${PAD_TOP + PLOT_H - 6}">Needs Focus</text>
        <text class="quadrant-label" x="${PAD_LEFT + PLOT_W - 6}" y="${PAD_TOP + PLOT_H - 6}" text-anchor="end">Heavy Effort</text>
    `;

    const yTicks = [yMin, Math.round((yMin + yMax) / 2), yMax];
    const yAxisHtml = yTicks
        .map((val) => {
            const y = yForGrade(val);
            return `<text class="chart-axis-label lining-nums" x="${PAD_LEFT - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${val}%</text>`;
        })
        .join("");

    const xTicks = [0, Math.round(xMax / 2), xMax];
    const xAxisHtml = xTicks
        .map((val) => {
            const x = xForHours(val);
            return `<text class="chart-axis-label lining-nums" x="${x.toFixed(1)}" y="${HEIGHT - 14}" text-anchor="middle">${val}h</text>`;
        })
        .join("");

    const dotsHtml = graded
        .map((p) => {
            const cx = xForHours(p.studyHours);
            const cy = yForGrade(p.currentGrade ?? 0);
            const color = resolveCourseColor(p.color);
            const tip = escapeHtml(
                `${p.code} (${p.name}): ${p.studyHours}h studied | ${p.currentGrade}% current (target ${p.targetGrade}%)`,
            );

            return `
                <g class="scatter-node" data-course-color="${color}">
                    <circle
                        class="scatter-dot"
                        cx="${cx.toFixed(1)}"
                        cy="${cy.toFixed(1)}"
                        r="8"
                        fill="var(--g-mid, #88c9eb)"
                        stroke="var(--metal-lead, #3d2a23)"
                        stroke-width="2"
                        data-tip="${tip}"
                        tabindex="0"
                    >
                        <title>${tip}</title>
                    </circle>
                    <text
                        class="scatter-code-label"
                        x="${(cx + 11).toFixed(1)}"
                        y="${(cy + 4).toFixed(1)}"
                    >${escapeHtml(p.code)}</text>
                </g>
            `;
        })
        .join("");

    return `
        <svg
            class="analytics-svg scatter-svg"
            viewBox="0 0 ${WIDTH} ${HEIGHT}"
            role="img"
            aria-label="Study hours versus current grade quadrant scatter plot"
        >
            ${quadrantsHtml}
            ${yAxisHtml}
            ${xAxisHtml}
            ${dotsHtml}
        </svg>
    `;
}
