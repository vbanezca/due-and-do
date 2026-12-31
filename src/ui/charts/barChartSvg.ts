import type { WeeklyCourseBreakdown } from "../../engine/telemetry";
import { resolveCourseColor } from "../../constants/courseColors";
import { escapeHtml } from "../escapeHtml";

const WIDTH = 520;
const HEIGHT = 260;
const PAD_LEFT = 42;
const PAD_RIGHT = 16;
const PAD_TOP = 20;
const PAD_BOTTOM = 44;
const PLOT_W = WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_H = HEIGHT - PAD_TOP - PAD_BOTTOM;

function chooseNiceMaxHours(rawMaxHours: number): number {
    if (rawMaxHours <= 2) return 4;
    if (rawMaxHours <= 4) return 6;
    if (rawMaxHours <= 8) return 10;
    if (rawMaxHours <= 12) return 14;
    return Math.ceil(rawMaxHours / 4) * 4;
}

export function renderWeeklyBarChartSvg(
    weeks: WeeklyCourseBreakdown[],
    weeklyGoalHours = 6,
): string {
    const maxDataHours = Math.max(
        weeklyGoalHours,
        ...weeks.map((w) => w.totalMinutes / 60),
    );
    const maxHours = chooseNiceMaxHours(maxDataHours);

    const yForHours = (hours: number): number =>
        PAD_TOP + PLOT_H - (hours / maxHours) * PLOT_H;

    const tickCount = 4;
    const yTicksHtml = Array.from({ length: tickCount + 1 }, (_, i) => {
        const val = (maxHours / tickCount) * i;
        const y = yForHours(val);
        const label = Number.isInteger(val) ? `${val}h` : `${val.toFixed(1)}h`;
        return `
            <line class="chart-grid-line" x1="${PAD_LEFT}" y1="${y.toFixed(1)}" x2="${WIDTH - PAD_RIGHT}" y2="${y.toFixed(1)}" />
            <text class="chart-axis-label lining-nums" x="${PAD_LEFT - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end">${label}</text>
        `;
    }).join("");

    const goalY = yForHours(weeklyGoalHours);
    const goalLineHtml = `
        <line
            class="chart-goal-line"
            x1="${PAD_LEFT}"
            y1="${goalY.toFixed(1)}"
            x2="${WIDTH - PAD_RIGHT}"
            y2="${goalY.toFixed(1)}"
        />
        <text class="chart-goal-label lining-nums" x="${WIDTH - PAD_RIGHT}" y="${(goalY - 5).toFixed(1)}" text-anchor="end">
            Goal: ${weeklyGoalHours}h
        </text>
    `;

    const slotW = weeks.length > 0 ? PLOT_W / weeks.length : PLOT_W;
    const barW = Math.min(34, Math.max(14, slotW * 0.56));

    const barsHtml = weeks
        .map((week, idx) => {
            const x = PAD_LEFT + idx * slotW + (slotW - barW) / 2;
            let currentTopY = PAD_TOP + PLOT_H;

            const segsHtml = week.segments
                .map((seg) => {
                    const segHours = seg.minutes / 60;
                    const segH = (segHours / maxHours) * PLOT_H;
                    currentTopY -= segH;
                    const color = resolveCourseColor(seg.color);
                    const tip = escapeHtml(
                        `${week.label} | ${seg.code}: ${seg.minutes}m (${segHours.toFixed(1)}h)`,
                    );

                    return `
                        <rect
                            class="bar-segment"
                            data-course-color="${color}"
                            x="${x.toFixed(1)}"
                            y="${currentTopY.toFixed(1)}"
                            width="${barW.toFixed(1)}"
                            height="${Math.max(1, segH).toFixed(1)}"
                            rx="2"
                            fill="var(--g-mid, #88c9eb)"
                            stroke="var(--g-deep, #4c8ec2)"
                            stroke-width="1"
                            data-tip="${tip}"
                            tabindex="0"
                        >
                            <title>${tip}</title>
                        </rect>
                    `;
                })
                .join("");

            const labelX = x + barW / 2;
            return `
                <g class="bar-week-group">
                    ${segsHtml}
                    <text class="chart-axis-label lining-nums" x="${labelX.toFixed(1)}" y="${HEIGHT - 18}" text-anchor="middle">
                        ${escapeHtml(week.label)}
                    </text>
                </g>
            `;
        })
        .join("");

    return `
        <svg
            class="analytics-svg bar-chart-svg"
            viewBox="0 0 ${WIDTH} ${HEIGHT}"
            role="img"
            aria-label="Weekly study hours by course over the last ${weeks.length} weeks"
        >
            ${yTicksHtml}
            ${barsHtml}
            ${goalLineHtml}
        </svg>
    `;
}
