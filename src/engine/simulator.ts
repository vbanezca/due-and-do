import type {
    Evaluation,
    FeasibilityStatus,
    SimulationResult,
} from "../types/models";

const STRETCH_THRESHOLD = 85;

// clamp a score to the 0..100 range, treating non-finite input as 0
export function clampScore(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return Math.min(100, Math.max(0, value));
}

export function roundScore(value: number): number {
    return Math.round(value * 100) / 100;
}

// solve for the average score needed on remainingWeight to reach targetGrade
export function calculateRequiredScore(
    earnedWeightedSum: number,
    remainingWeight: number,
    targetGrade: number,
    totalWeight = 100,
): number | null {
    if (remainingWeight <= 0) return null;

    const neededWeightedSum = targetGrade * totalWeight - earnedWeightedSum;
    const rawRequired = neededWeightedSum / remainingWeight;

    // clamp lower bound at 0, but leave >100 unclamped so the ui can show the shortfall
    return roundScore(Math.max(0, rawRequired));
}

export function classifyFeasibility(params: {
    projectedGrade: number | null;
    remainingWeight: number;
    minPossibleGrade: number;
    requiredRemainingScore: number | null;
    targetGrade: number;
}): FeasibilityStatus {
    const {
        projectedGrade,
        remainingWeight,
        minPossibleGrade,
        requiredRemainingScore,
        targetGrade,
    } = params;

    if (remainingWeight <= 0) {
        if (projectedGrade !== null && projectedGrade >= targetGrade) {
            return "guaranteed";
        }
        return "impossible";
    }

    if (minPossibleGrade >= targetGrade) {
        return "guaranteed";
    }

    if (requiredRemainingScore === null || requiredRemainingScore > 100) {
        return "impossible";
    }

    if (requiredRemainingScore > STRETCH_THRESHOLD) {
        return "stretch";
    }

    return "achievable";
}

export function simulateCourseGrade(
    evaluations: Evaluation[],
    targetGrade: number,
    hypotheticalScores: Record<string, number> = {},
): SimulationResult {
    const safeTarget = clampScore(targetGrade);

    let currentGradedWeight = 0;
    let simulatedWeight = 0;
    let earnedWeightedSum = 0;

    for (const ev of evaluations) {
        const weight = Math.max(0, ev.weight);
        if (weight === 0) continue;

        const hasHypothetical =
            Object.prototype.hasOwnProperty.call(hypotheticalScores, ev.id) &&
            Number.isFinite(hypotheticalScores[ev.id]);

        if (hasHypothetical) {
            const score = clampScore(hypotheticalScores[ev.id]);
            simulatedWeight += weight;
            earnedWeightedSum += score * weight;
        } else if (ev.status === "graded" && ev.score !== undefined) {
            const score = clampScore(ev.score);
            currentGradedWeight += weight;
            earnedWeightedSum += score * weight;
        }
    }

    const accountedWeight = currentGradedWeight + simulatedWeight;
    const remainingWeight = Math.max(0, 100 - accountedWeight);
    const totalWeight = accountedWeight + remainingWeight;

    const projectedGrade =
        accountedWeight > 0
            ? roundScore(earnedWeightedSum / accountedWeight)
            : null;

    const minPossibleGrade = roundScore(earnedWeightedSum / totalWeight);
    const maxPossibleGrade = roundScore(
        (earnedWeightedSum + 100 * remainingWeight) / totalWeight,
    );

    const requiredRemainingScore = calculateRequiredScore(
        earnedWeightedSum,
        remainingWeight,
        safeTarget,
        totalWeight,
    );

    const feasibility = classifyFeasibility({
        projectedGrade,
        remainingWeight,
        minPossibleGrade,
        requiredRemainingScore,
        targetGrade: safeTarget,
    });

    return {
        projectedGrade,
        currentGradedWeight: roundScore(currentGradedWeight),
        simulatedWeight: roundScore(simulatedWeight),
        remainingWeight: roundScore(remainingWeight),
        requiredRemainingScore,
        minPossibleGrade,
        maxPossibleGrade,
        feasibility,
        targetGrade: safeTarget,
    };
}
