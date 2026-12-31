import type { HeatmapMatrix } from "../../engine/telemetry";
import { escapeHtml } from "../escapeHtml";

const CELL_SIZE = 15;
const CELL_GAP = 4;
const STEP = CELL_SIZE + CELL_GAP;
const LEFT_PAD = 34;
const TOP_PAD = 22;
const LEGEND_HEIGHT = 28;

const WEEKDAY_LABELS: Array<{ dayIndex: number; label: string }> = [
    { dayIndex: 1, label: "Mon" },
    { dayIndex: 3, label: "Wed" },
    { dayIndex: 5, label: "Fri" },
];

export function renderHeatmapSvg(matrix: HeatmapMatrix): string {
    const numWeeks = matrix.weeks.length;
    const width = LEFT_PAD + numWeeks * STEP + 8;
    const height = TOP_PAD + 7 * STEP + LEGEND_HEIGHT;

    const monthLabelsHtml = matrix.monthLabels
        .map((m) => {
            const x = LEFT_PAD + m.weekIndex * STEP;
            return `<text class="chart-axis-label" x="${x}" y="14">${escapeHtml(m.label)}</text>`;
        })
        .join("");

    const weekdayLabelsHtml = WEEKDAY_LABELS.map((w) => {
        const y = TOP_PAD + w.dayIndex * STEP + 11;
        return `<text class="chart-axis-label" x="2" y="${y}">${w.label}</text>`;
    }).join("");

    const tilesHtml = matrix.weeks
        .map((week, wIdx) =>
            week
                .map((cell, dIdx) => {
                    const x = LEFT_PAD + wIdx * STEP;
                    const y = TOP_PAD + dIdx * STEP;

                    if (cell.isFuture) {
                        return `<rect class="heatmap-tile heatmap-tile--future" x="${x}" y="${y}" width="${CELL_SIZE}" height="${CELL_SIZE}" rx="3" />`;
                    }

                    const sessionWord =
                        cell.sessions === 1 ? "session" : "sessions";
                    const tip = escapeHtml(
                        `${cell.dateKey}: ${cell.minutes}m (${cell.sessions} ${sessionWord})`,
                    );

                    return `
                        <rect
                            class="heatmap-tile heatmap-tile--${cell.intensityLevel}"
                            x="${x}"
                            y="${y}"
                            width="${CELL_SIZE}"
                            height="${CELL_SIZE}"
                            rx="3"
                            data-tip="${tip}"
                            tabindex="0"
                        >
                            <title>${tip}</title>
                        </rect>
                    `;
                })
                .join(""),
        )
        .join("");

    const legendY = TOP_PAD + 7 * STEP + 10;
    const legendStartX = width - 138;
    const legendSwatches = [0, 1, 2, 3, 4]
        .map((lvl, idx) => {
            const x = legendStartX + 34 + idx * 16;
            return `<rect class="heatmap-tile heatmap-tile--${lvl}" x="${x}" y="${legendY}" width="12" height="12" rx="2.5" />`;
        })
        .join("");

    return `
        <svg
            class="analytics-svg heatmap-svg"
            viewBox="0 0 ${width} ${height}"
            role="img"
            aria-label="16-week focus activity heatmap"
        >
            <g class="heatmap-months">${monthLabelsHtml}</g>
            <g class="heatmap-weekdays">${weekdayLabelsHtml}</g>
            <g class="heatmap-tiles">${tilesHtml}</g>
            <g class="heatmap-legend" aria-hidden="true">
                <text class="chart-axis-label" x="${legendStartX}" y="${legendY + 10}">Less</text>
                ${legendSwatches}
                <text class="chart-axis-label" x="${legendStartX + 116}" y="${legendY + 10}">More</text>
            </g>
        </svg>
    `;
}
