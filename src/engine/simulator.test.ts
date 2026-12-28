import { describe, expect, it } from "vitest";
import type { Evaluation } from "../types/models";
import {
    buildBestCaseScores,
    buildRealisticScores,
    clampScore,
    clearHypotheticalScore,
    compareScenarios,
    rankEvaluationSensitivity,
    resetHypotheticalScores,
    sanitizeHypotheticalScores,
    setHypotheticalScore,
    simulateCourseGrade,
} from "./simulator";

function makeEval(
    overrides: Partial<Evaluation> & {
        id: string;
        title: string;
        weight: number;
    },
): Evaluation {
    return {
        courseId: "c1",
        dueDate: "2026-11-15",
        status: "upcoming",
        ...overrides,
    };
}

describe("simulateCourseGrade - required score solver", () => {
    it("solves achievable target with exact required score and min/max bounds", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Quiz 1",
                weight: 20,
                score: 80,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Midterm",
                weight: 30,
                score: 90,
                status: "graded",
            }),
            makeEval({
                id: "e3",
                title: "Final",
                weight: 50,
                status: "upcoming",
            }),
        ];

        // earned = 80*20 + 90*30 = 4300, needed for 85 = 8500 -> 4200 / 50 = 84
        const result = simulateCourseGrade(evals, 85);

        expect(result.projectedGrade).toBe(86);
        expect(result.currentGradedWeight).toBe(50);
        expect(result.simulatedWeight).toBe(0);
        expect(result.remainingWeight).toBe(50);
        expect(result.requiredRemainingScore).toBe(84);
        expect(result.minPossibleGrade).toBe(43);
        expect(result.maxPossibleGrade).toBe(93);
        expect(result.feasibility).toBe("achievable");
    });

    it("classifies required score above 85 and up to 100 as stretch", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Quiz 1",
                weight: 20,
                score: 80,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Midterm",
                weight: 30,
                score: 90,
                status: "graded",
            }),
            makeEval({
                id: "e3",
                title: "Final",
                weight: 50,
                status: "upcoming",
            }),
        ];

        // needed for 90 = 9000 -> (9000 - 4300) / 50 = 94
        const result = simulateCourseGrade(evals, 90);

        expect(result.requiredRemainingScore).toBe(94);
        expect(result.feasibility).toBe("stretch");
    });

    it("applies hypothetical scores without mutating the evaluations array", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Quiz 1",
                weight: 20,
                score: 80,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Midterm",
                weight: 30,
                status: "upcoming",
            }),
            makeEval({
                id: "e3",
                title: "Final",
                weight: 50,
                status: "upcoming",
            }),
        ];
        const snapshot = structuredClone(evals);

        const result = simulateCourseGrade(evals, 85, { e2: 90 });

        expect(result.currentGradedWeight).toBe(20);
        expect(result.simulatedWeight).toBe(30);
        expect(result.remainingWeight).toBe(50);
        expect(result.projectedGrade).toBe(86);
        expect(result.requiredRemainingScore).toBe(84);
        expect(evals).toEqual(snapshot);
    });
});

describe("simulateCourseGrade - boundaries and edge cases", () => {
    it("marks target impossible when required remaining score exceeds 100", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Midterm",
                weight: 60,
                score: 70,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Final",
                weight: 40,
                status: "upcoming",
            }),
        ];

        // earned = 4200, needed for 90 = 9000 -> 4800 / 40 = 120
        const result = simulateCourseGrade(evals, 90);

        expect(result.requiredRemainingScore).toBe(120);
        expect(result.maxPossibleGrade).toBe(82);
        expect(result.feasibility).toBe("impossible");
    });

    it("marks target guaranteed when minPossibleGrade already meets target", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Coursework",
                weight: 80,
                score: 95,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Final",
                weight: 20,
                status: "upcoming",
            }),
        ];

        // minPossibleGrade = 76 >= 75, required score clamps at 0
        const result = simulateCourseGrade(evals, 75);

        expect(result.minPossibleGrade).toBe(76);
        expect(result.requiredRemainingScore).toBe(0);
        expect(result.feasibility).toBe("guaranteed");
    });

    it("handles zero remaining weight safely for both met and missed targets", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Midterm",
                weight: 40,
                score: 80,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Final",
                weight: 60,
                status: "upcoming",
            }),
        ];

        // projected = (3200 + 5400) / 100 = 86
        const met = simulateCourseGrade(evals, 85, { e2: 90 });
        expect(met.remainingWeight).toBe(0);
        expect(met.requiredRemainingScore).toBeNull();
        expect(met.projectedGrade).toBe(86);
        expect(met.minPossibleGrade).toBe(86);
        expect(met.maxPossibleGrade).toBe(86);
        expect(met.feasibility).toBe("guaranteed");
        expect(Number.isNaN(met.projectedGrade)).toBe(false);

        const missed = simulateCourseGrade(evals, 90, { e2: 90 });
        expect(missed.remainingWeight).toBe(0);
        expect(missed.requiredRemainingScore).toBeNull();
        expect(missed.projectedGrade).toBe(86);
        expect(missed.feasibility).toBe("impossible");
    });

    it("clamps out-of-range hypothetical scores to 0..100", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Part 1",
                weight: 50,
                status: "upcoming",
            }),
            makeEval({
                id: "e2",
                title: "Part 2",
                weight: 50,
                status: "upcoming",
            }),
        ];

        const result = simulateCourseGrade(evals, 80, { e1: 140, e2: -25 });

        expect(result.projectedGrade).toBe(50);
        expect(clampScore(-10)).toBe(0);
        expect(clampScore(150)).toBe(100);
        expect(clampScore(Number.NaN)).toBe(0);
    });
});

describe("scenario diffing and presets", () => {
    it("computes projectedDelta, requiredScoreDelta, and feasibilityChanged", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Quiz",
                weight: 40,
                score: 80,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Midterm",
                weight: 30,
                status: "upcoming",
            }),
            makeEval({
                id: "e3",
                title: "Final",
                weight: 30,
                status: "upcoming",
            }),
        ];

        // base (e2=70): projected 75.71, required 106.67 (impossible)
        // next (e2=90): projected 84.29, required 86.67 (stretch)
        const comparison = compareScenarios(evals, 85, { e2: 70 }, { e2: 90 });

        expect(comparison.base.feasibility).toBe("impossible");
        expect(comparison.next.feasibility).toBe("stretch");
        expect(comparison.projectedDelta).toBe(8.58);
        expect(comparison.requiredScoreDelta).toBe(-20);
        expect(comparison.feasibilityChanged).toBe(true);
    });

    it("builds best-case and realistic score maps with fallback when ungraded", () => {
        const mixedEvals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Quiz",
                weight: 40,
                score: 88,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Lab",
                weight: 30,
                status: "upcoming",
            }),
            makeEval({
                id: "e3",
                title: "Final",
                weight: 30,
                status: "in_progress",
            }),
        ];

        expect(buildBestCaseScores(mixedEvals)).toEqual({ e2: 100, e3: 100 });
        expect(buildRealisticScores(mixedEvals)).toEqual({ e2: 88, e3: 88 });

        const ungradedOnly: Evaluation[] = [
            makeEval({
                id: "e2",
                title: "Lab",
                weight: 30,
                status: "upcoming",
            }),
            makeEval({
                id: "e3",
                title: "Final",
                weight: 70,
                status: "upcoming",
            }),
        ];

        expect(buildRealisticScores(ungradedOnly)).toEqual({ e2: 80, e3: 80 });
        expect(buildRealisticScores(ungradedOnly, 75)).toEqual({
            e2: 75,
            e3: 75,
        });
    });
});

describe("rankEvaluationSensitivity", () => {
    it("ranks ungraded evaluations by weight descending and tie-breaks by maxUpsidePoints", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Quiz 1",
                weight: 20,
                score: 80,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Lab 2",
                weight: 20,
                status: "upcoming",
            }),
            makeEval({
                id: "e3",
                title: "Project",
                weight: 20,
                status: "upcoming",
            }),
            makeEval({
                id: "e4",
                title: "Final Exam",
                weight: 40,
                status: "upcoming",
            }),
        ];

        const ranked = rankEvaluationSensitivity(evals, 85, { e2: 60 });

        expect(ranked.map((item) => item.evaluationId)).toEqual([
            "e4",
            "e3",
            "e2",
        ]);

        expect(ranked[0]).toEqual({
            evaluationId: "e4",
            title: "Final Exam",
            weight: 40,
            currentAssumedScore: 0,
            pointsPerTenPercent: 4,
            maxUpsidePoints: 40,
            projectedIfAced: 85,
            reachesTargetIfAced: true,
        });

        expect(ranked[1]).toEqual({
            evaluationId: "e3",
            title: "Project",
            weight: 20,
            currentAssumedScore: 0,
            pointsPerTenPercent: 2,
            maxUpsidePoints: 20,
            projectedIfAced: 80,
            reachesTargetIfAced: false,
        });

        expect(ranked[2]).toEqual({
            evaluationId: "e2",
            title: "Lab 2",
            weight: 20,
            currentAssumedScore: 60,
            pointsPerTenPercent: 2,
            maxUpsidePoints: 8,
            projectedIfAced: 90,
            reachesTargetIfAced: true,
        });
    });
});

describe("immutable hypothetical score helpers", () => {
    it("sets and clears scores without mutating the original map", () => {
        const original = { e1: 75 };

        const updated = setHypotheticalScore(original, "e2", 125);
        expect(updated).toEqual({ e1: 75, e2: 100 });
        expect(original).toEqual({ e1: 75 });

        const cleared = clearHypotheticalScore(updated, "e1");
        expect(cleared).toEqual({ e2: 100 });
        expect(updated).toEqual({ e1: 75, e2: 100 });

        expect(resetHypotheticalScores()).toEqual({});
    });

    it("sanitizes stale, already-graded, and out-of-range entries", () => {
        const evals: Evaluation[] = [
            makeEval({
                id: "e1",
                title: "Graded Quiz",
                weight: 20,
                score: 85,
                status: "graded",
            }),
            makeEval({
                id: "e2",
                title: "Upcoming Lab",
                weight: 30,
                status: "upcoming",
            }),
            makeEval({
                id: "e3",
                title: "Final",
                weight: 50,
                status: "in_progress",
            }),
        ];

        const rawScores = {
            e1: 95,
            e2: 120,
            e3: -15,
            deletedId: 80,
        };

        const sanitized = sanitizeHypotheticalScores(evals, rawScores);

        expect(sanitized).toEqual({ e2: 100, e3: 0 });
        expect(rawScores).toEqual({
            e1: 95,
            e2: 120,
            e3: -15,
            deletedId: 80,
        });
    });
});
