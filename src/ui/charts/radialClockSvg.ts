import { findPeakFocusWindow, type HourlyBucket } from "../../engine/telemetry";
import { escapeHtml } from "../escapeHtml";

const SIZE = 300;
const CX = SIZE / 2;
const CY = SIZE / 2;
const INNER_R = 46;
const MAX_OUTER_R = 110;
const INTERRUPT_RING_R = 119;
const LABEL_R = 135;

// 0 deg at 12 o'clock, increasing clockwise
function polarToCartesian(
    cx: number,
    cy: number,
    radius: number,
    angleDeg: number,
): { x: number; y: number } {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
        x: cx + radius * Math.cos(rad),
        y: cy + radius * Math.sin(rad),
    };
}

function describeSectorPath(
    innerR: number,
    outerR: number,
    startDeg: number,
    endDeg: number,
): string {
    const p1 = polarToCartesian(CX, CY, outerR, startDeg);
    const p2 = polarToCartesian(CX, CY, outerR, endDeg);
    const p3 = polarToCartesian(CX, CY, innerR, endDeg);
    const p4 = polarToCartesian(CX, CY, innerR, startDeg);

    return [
        `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
        `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
        `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
        `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
        "Z",
    ].join(" ");
}

function formatHourRange(hour: number): string {
    const fmt = (h: number): string => {
        const norm = h % 24;
        if (norm === 0) return "12a";
        if (norm === 12) return "12p";
        return norm < 12 ? `${norm}a` : `${norm - 12}p`;
    };
    return `${fmt(hour)} - ${fmt(hour + 1)}`;
}

const CLOCK_LABELS: Array<{ hour: number; text: string }> = [
    { hour: 0, text: "12a" },
    { hour: 3, text: "3a" },
    { hour: 6, text: "6a" },
    { hour: 9, text: "9a" },
    { hour: 12, text: "12p" },
    { hour: 15, text: "3p" },
    { hour: 18, text: "6p" },
    { hour: 21, text: "9p" },
];

export function renderRadialClockSvg(buckets: HourlyBucket[]): string {
    const maxMinutes = Math.max(1, ...buckets.map((b) => b.totalMinutes));
    const peakWindow = findPeakFocusWindow(buckets, 2);

    const wedgesHtml = buckets
        .map((b) => {
            const startDeg = b.hour * 15 + 1;
            const endDeg = (b.hour + 1) * 15 - 1;
            const ratio = b.totalMinutes / maxMinutes;
            const outerR =
                b.totalMinutes > 0
                    ? INNER_R + 12 + ratio * (MAX_OUTER_R - INNER_R - 12)
                    : INNER_R + 6;

            const sectorClass =
                b.totalMinutes === 0
                    ? "clock-wedge clock-wedge--empty"
                    : ratio >= 0.65
                      ? "clock-wedge clock-wedge--peak"
                      : "clock-wedge clock-wedge--active";

            const tip = escapeHtml(
                `${formatHourRange(b.hour)}: ${b.totalMinutes}m (${b.sessionCount} sessions, ${b.totalInterruptions} interruptions)`,
            );

            const midDeg = (startDeg + endDeg) / 2;
            const intPt = polarToCartesian(CX, CY, INTERRUPT_RING_R, midDeg);
            const interruptDot =
                b.totalInterruptions > 0
                    ? `<circle class="clock-interrupt-dot" cx="${intPt.x.toFixed(1)}" cy="${intPt.y.toFixed(1)}" r="${Math.min(5, 2.5 + b.totalInterruptions * 0.5).toFixed(1)}" />`
                    : "";

            return `
                <path
                    class="${sectorClass}"
                    d="${describeSectorPath(INNER_R, outerR, startDeg, endDeg)}"
                    data-tip="${tip}"
                    tabindex="0"
                >
                    <title>${tip}</title>
                </path>
                ${interruptDot}
            `;
        })
        .join("");

    const labelsHtml = CLOCK_LABELS.map((item) => {
        const pt = polarToCartesian(CX, CY, LABEL_R, item.hour * 15);
        return `
            <text
                class="chart-axis-label lining-nums"
                x="${pt.x.toFixed(1)}"
                y="${(pt.y + 4).toFixed(1)}"
                text-anchor="middle"
            >${item.text}</text>
        `;
    }).join("");

    const centerTop = peakWindow ? "PEAK" : "NO DATA";
    const centerBottom = peakWindow ?? "Log focus";

    return `
        <svg
            class="analytics-svg radial-clock-svg"
            viewBox="0 0 ${SIZE} ${SIZE}"
            role="img"
            aria-label="24-hour peak productivity polar clock"
        >
            <circle class="clock-guide-ring" cx="${CX}" cy="${CY}" r="${INNER_R}" />
            <circle class="clock-guide-ring" cx="${CX}" cy="${CY}" r="${MAX_OUTER_R}" />
            ${wedgesHtml}
            ${labelsHtml}
            <text class="clock-center-label" x="${CX}" y="${CY - 6}" text-anchor="middle">${centerTop}</text>
            <text class="clock-center-value lining-nums" x="${CX}" y="${CY + 12}" text-anchor="middle">${escapeHtml(centerBottom)}</text>
        </svg>
    `;
}
