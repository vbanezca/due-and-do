import type { FeasibilityStatus, SimulationResult } from "../../types/models";
import { clampScore } from "../../engine/simulator";
import { escapeHtml } from "../escapeHtml";

const CX = 180;
const CY = 176;
const ARC_RADIUS = 114;
const RANGE_RADIUS = 94;
const BEZEL_RADIUS = 130;
const TICK_INNER_RADIUS = 124;
const TICK_OUTER_RADIUS = 134;
const LABEL_RADIUS = 148;
const ARC_LENGTH = Math.PI * ARC_RADIUS;
const TICK_VALUES = [0, 25, 50, 75, 100];

const FEASIBILITY_META: Record<
    FeasibilityStatus,
    { label: string; stroke: string; ink: string; rangeStroke: string }
> = {
    guaranteed: {
        label: "Guaranteed",
        stroke: "var(--glass-sage-deep, #8ea874)",
        ink: "var(--glass-sage-ink, #334525)",
        rangeStroke: "var(--glass-sage-mid, #c9ddae)",
    },
    achievable: {
        label: "Achievable",
        stroke: "var(--glass-blue-deep, #4c8ec2)",
        ink: "var(--glass-blue-ink, #1e3f5a)",
        rangeStroke: "var(--glass-blue-mid, #88c9eb)",
    },
    stretch: {
        label: "Stretch",
        stroke: "var(--glass-amber-deep, #c97b36)",
        ink: "var(--glass-amber-ink, #472710)",
        rangeStroke: "var(--glass-amber-mid, #edb464)",
    },
    impossible: {
        label: "Impossible",
        stroke: "var(--glass-pink-deep, #c96a8b)",
        ink: "var(--glass-pink-ink, #592237)",
        rangeStroke: "var(--glass-pink-mid, #f0a3bc)",
    },
};

// map 0..100 across the upper semicircle from 180 deg (left) to 0 deg (right)
export function gradeToAngleDeg(grade: number): number {
    const clamped = clampScore(grade);
    return 180 - (clamped / 100) * 180;
}

// svg y grows downward, so subtract sin to place the arc above the center
export function polarToCartesian(
    cx: number,
    cy: number,
    radius: number,
    angleDeg: number,
): { x: number; y: number } {
    const rad = (angleDeg * Math.PI) / 180;
    return {
        x: cx + radius * Math.cos(rad),
        y: cy - radius * Math.sin(rad),
    };
}

// build a clockwise upper-semicircle arc path from startGrade to endGrade
export function describeGradeArc(
    cx: number,
    cy: number,
    radius: number,
    startGrade: number,
    endGrade: number,
): string {
    const start = clampScore(startGrade);
    const end = clampScore(endGrade);
    if (end - start < 0.01) return "";

    const startPt = polarToCartesian(cx, cy, radius, gradeToAngleDeg(start));
    const endPt = polarToCartesian(cx, cy, radius, gradeToAngleDeg(end));

    return `M ${startPt.x.toFixed(2)} ${startPt.y.toFixed(2)} A ${radius} ${radius} 0 0 1 ${endPt.x.toFixed(2)} ${endPt.y.toFixed(2)}`;
}

function formatPercent(value: number | null): string {
    if (value === null) return "--";
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

function getProgressOffset(projectedGrade: number | null): number {
    if (projectedGrade === null) return ARC_LENGTH;
    const ratio = clampScore(projectedGrade) / 100;
    return ARC_LENGTH * (1 - ratio);
}

function getTargetTransform(targetGrade: number): string {
    const angleDeg = gradeToAngleDeg(targetGrade);
    const pos = polarToCartesian(CX, CY, ARC_RADIUS, angleDeg);
    // rotate so the marker points inward toward the gauge center
    const rotation = 90 - angleDeg;
    return `translate(${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}) rotate(${rotation.toFixed(2)})`;
}

function buildGaugeAriaLabel(result: SimulationResult): string {
    const meta = FEASIBILITY_META[result.feasibility];
    const targetText = formatPercent(result.targetGrade);
    const minText = formatPercent(result.minPossibleGrade);
    const maxText = formatPercent(result.maxPossibleGrade);

    if (result.projectedGrade === null) {
        return `No graded or simulated scores yet, ${meta.label} for target ${targetText}. Reachable range ${minText} to ${maxText}.`;
    }

    const projectedText = formatPercent(result.projectedGrade);
    return `Projected grade ${projectedText}, ${meta.label} for target ${targetText}. Reachable range ${minText} to ${maxText}.`;
}

function renderTicksMarkup(): string {
    return TICK_VALUES.map((val) => {
        const angle = gradeToAngleDeg(val);
        const inner = polarToCartesian(CX, CY, TICK_INNER_RADIUS, angle);
        const outer = polarToCartesian(CX, CY, TICK_OUTER_RADIUS, angle);
        const labelPt = polarToCartesian(CX, CY, LABEL_RADIUS, angle);

        return `
            <line
                class="grade-gauge__tick"
                x1="${inner.x.toFixed(2)}"
                y1="${inner.y.toFixed(2)}"
                x2="${outer.x.toFixed(2)}"
                y2="${outer.y.toFixed(2)}"
                stroke="var(--metal-bronze, #91684b)"
                stroke-width="1.5"
                stroke-linecap="round"
            />
            <text
                class="grade-gauge__tick-label lining-nums"
                x="${labelPt.x.toFixed(2)}"
                y="${(labelPt.y + 4).toFixed(2)}"
                text-anchor="middle"
                font-size="11"
                fill="var(--ink-muted, #8f7463)"
            >${val}%</text>
        `;
    }).join("");
}

export function renderGradeGaugeSvg(result: SimulationResult): string {
    const meta = FEASIBILITY_META[result.feasibility];
    const bezelPath = describeGradeArc(CX, CY, BEZEL_RADIUS, 0, 100);
    const trackPath = describeGradeArc(CX, CY, ARC_RADIUS, 0, 100);
    const rangePath = describeGradeArc(
        CX,
        CY,
        RANGE_RADIUS,
        result.minPossibleGrade,
        result.maxPossibleGrade,
    );
    const progressOffset = getProgressOffset(result.projectedGrade);
    const progressOpacity = result.projectedGrade === null ? "0" : "1";
    const targetTransform = getTargetTransform(result.targetGrade);
    const ariaLabel = escapeHtml(buildGaugeAriaLabel(result));

    return `
        <svg
            class="grade-gauge grade-gauge--${result.feasibility}"
            viewBox="0 0 360 205"
            role="img"
            aria-label="${ariaLabel}"
            data-grade-gauge
        >
            <path
                class="grade-gauge__bezel"
                d="${bezelPath}"
                fill="none"
                stroke="var(--metal-brass, #c89f74)"
                stroke-width="2"
                stroke-linecap="round"
            />

            <g class="grade-gauge__ticks" aria-hidden="true">
                ${renderTicksMarkup()}
            </g>

            <path
                class="grade-gauge__track"
                d="${trackPath}"
                fill="none"
                stroke="var(--hairline-parchment, #d9c3a5)"
                stroke-width="16"
                stroke-linecap="round"
            />

            <path
                class="grade-gauge__range"
                data-gauge-range
                d="${rangePath}"
                fill="none"
                stroke="${meta.rangeStroke}"
                stroke-width="6"
                stroke-linecap="round"
                opacity="0.7"
            />

            <path
                class="grade-gauge__progress"
                data-gauge-progress
                d="${trackPath}"
                fill="none"
                stroke="${meta.stroke}"
                stroke-width="16"
                stroke-linecap="round"
                stroke-dasharray="${ARC_LENGTH.toFixed(2)}"
                stroke-dashoffset="${progressOffset.toFixed(2)}"
                stroke-opacity="${progressOpacity}"
            />

            <g
                class="grade-gauge__target-marker"
                data-gauge-target-marker
                transform="${targetTransform}"
                aria-hidden="true"
            >
                <line
                    x1="0"
                    y1="-14"
                    x2="0"
                    y2="11"
                    stroke="var(--metal-lead, #3d2a23)"
                    stroke-width="2.2"
                    stroke-linecap="round"
                />
                <polygon
                    points="0,-20 5,-14 0,-8 -5,-14"
                    fill="var(--metal-highlight, #f0d8b2)"
                    stroke="var(--metal-lead, #3d2a23)"
                    stroke-width="1.5"
                />
            </g>

            <text
                class="grade-gauge__value lining-nums"
                data-gauge-grade
                x="${CX}"
                y="134"
                text-anchor="middle"
                font-size="34"
                font-weight="700"
                fill="var(--ink-primary, #36241d)"
            >${formatPercent(result.projectedGrade)}</text>

            <text
                class="grade-gauge__status"
                data-gauge-status
                x="${CX}"
                y="158"
                text-anchor="middle"
                font-size="13"
                font-weight="700"
                letter-spacing="0.06em"
                fill="${meta.ink}"
            >${meta.label.toUpperCase()}</text>

            <text
                class="grade-gauge__target lining-nums"
                data-gauge-target
                x="${CX}"
                y="180"
                text-anchor="middle"
                font-size="12"
                fill="var(--ink-secondary, #664c3e)"
            >Target: ${formatPercent(result.targetGrade)}</text>
        </svg>
    `;
}

export function updateGradeGaugeSvg(
    svgEl: SVGSVGElement,
    result: SimulationResult,
): void {
    const meta = FEASIBILITY_META[result.feasibility];

    svgEl.setAttribute(
        "class",
        `grade-gauge grade-gauge--${result.feasibility}`,
    );
    svgEl.setAttribute("aria-label", buildGaugeAriaLabel(result));

    const progressEl = svgEl.querySelector<SVGPathElement>(
        "[data-gauge-progress]",
    );
    if (progressEl) {
        progressEl.setAttribute(
            "stroke-dashoffset",
            getProgressOffset(result.projectedGrade).toFixed(2),
        );
        progressEl.setAttribute("stroke", meta.stroke);
        progressEl.setAttribute(
            "stroke-opacity",
            result.projectedGrade === null ? "0" : "1",
        );
    }

    const rangeEl = svgEl.querySelector<SVGPathElement>("[data-gauge-range]");
    if (rangeEl) {
        const nextRangePath = describeGradeArc(
            CX,
            CY,
            RANGE_RADIUS,
            result.minPossibleGrade,
            result.maxPossibleGrade,
        );
        rangeEl.setAttribute("d", nextRangePath);
        rangeEl.setAttribute("stroke", meta.rangeStroke);
    }

    const markerEl = svgEl.querySelector<SVGGElement>(
        "[data-gauge-target-marker]",
    );
    if (markerEl) {
        markerEl.setAttribute(
            "transform",
            getTargetTransform(result.targetGrade),
        );
    }

    const gradeEl = svgEl.querySelector<SVGTextElement>("[data-gauge-grade]");
    if (gradeEl) {
        gradeEl.textContent = formatPercent(result.projectedGrade);
    }

    const statusEl = svgEl.querySelector<SVGTextElement>("[data-gauge-status]");
    if (statusEl) {
        statusEl.textContent = meta.label.toUpperCase();
        statusEl.setAttribute("fill", meta.ink);
    }

    const targetEl = svgEl.querySelector<SVGTextElement>("[data-gauge-target]");
    if (targetEl) {
        targetEl.textContent = `Target: ${formatPercent(result.targetGrade)}`;
    }
}
