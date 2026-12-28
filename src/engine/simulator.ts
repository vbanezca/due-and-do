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

export interface ScenarioComparison {
    base: SimulationResult;
    next: SimulationResult;
    projectedDelta: number | null;
    requiredScoreDelta: number | null;
    feasibilityChanged: boolean;
}

export interface EvaluationSensitivity {
    evaluationId: string;
    title: string;
    weight: number;
    currentAssumedScore: number;
    pointsPerTenPercent: number;
    maxUpsidePoints: number;
    projectedIfAced: number | null;
    reachesTargetIfAced: boolean;
}

function isGradedEvaluation(ev: Evaluation): boolean {
    return ev.status === "graded" && ev.score !== undefined;
}

export function setHypotheticalScore(
    scores: Record<string, number>,
    evaluationId: string,
    score: number,
): Record<string, number> {
    return {
        ...scores,
        [evaluationId]: clampScore(score),
    };
}

export function clearHypotheticalScore(
    scores: Record<string, number>,
    evaluationId: string,
): Record<string, number> {
    const next: Record<string, number> = {};
    for (const [id, value] of Object.entries(scores)) {
        if (id !== evaluationId) {
            next[id] = value;
        }
    }
    return next;
}

export function resetHypotheticalScores(): Record<string, number> {
    return {};
}

// drop stale or already-graded keys and clamp remaining scores to 0..100
export function sanitizeHypotheticalScores(
    evaluations: Evaluation[],
    scores: Record<string, number>,
): Record<string, number> {
    const ungradedIds = new Set(
        evaluations.filter((ev) => !isGradedEvaluation(ev)).map((ev) => ev.id),
    );

    const sanitized: Record<string, number> = {};
    for (const [id, value] of Object.entries(scores)) {
        if (!ungradedIds.has(id) || !Number.isFinite(value)) continue;
        sanitized[id] = clampScore(value);
    }
    return sanitized;
}

export function buildBestCaseScores(
    evaluations: Evaluation[],
): Record<string, number> {
    const scores: Record<string, number> = {};
    for (const ev of evaluations) {
        if (!isGradedEvaluation(ev)) {
            scores[ev.id] = 100;
        }
    }
    return scores;
}

export function buildRealisticScores(
    evaluations: Evaluation[],
    fallbackScore = 80,
): Record<string, number> {
    const currentStanding = simulateCourseGrade(evaluations, 0);
    const baseline = clampScore(
        currentStanding.projectedGrade ?? fallbackScore,
    );

    const scores: Record<string, number> = {};
    for (const ev of evaluations) {
        if (!isGradedEvaluation(ev)) {
            scores[ev.id] = baseline;
        }
    }
    return scores;
}

export function compareScenarios(
    evaluations: Evaluation[],
    targetGrade: number,
    baseScores: Record<string, number>,
    nextScores: Record<string, number>,
): ScenarioComparison {
    const base = simulateCourseGrade(evaluations, targetGrade, baseScores);
    const next = simulateCourseGrade(evaluations, targetGrade, nextScores);

    const projectedDelta =
        base.projectedGrade !== null && next.projectedGrade !== null
            ? roundScore(next.projectedGrade - base.projectedGrade)
            : null;

    const requiredScoreDelta =
        base.requiredRemainingScore !== null &&
        next.requiredRemainingScore !== null
            ? roundScore(
                  next.requiredRemainingScore - base.requiredRemainingScore,
              )
            : null;

    return {
        base,
        next,
        projectedDelta,
        requiredScoreDelta,
        feasibilityChanged: base.feasibility !== next.feasibility,
    };
}

export function rankEvaluationSensitivity(
    evaluations: Evaluation[],
    targetGrade: number,
    hypotheticalScores: Record<string, number> = {},
): EvaluationSensitivity[] {
    const safeTarget = clampScore(targetGrade);
    const results: EvaluationSensitivity[] = [];

    for (const ev of evaluations) {
        if (isGradedEvaluation(ev)) continue;

        const weight = Math.max(0, ev.weight);
        if (weight === 0) continue;

        const hasHypothetical =
            Object.prototype.hasOwnProperty.call(hypotheticalScores, ev.id) &&
            Number.isFinite(hypotheticalScores[ev.id]);

        const currentAssumedScore = hasHypothetical
            ? clampScore(hypotheticalScores[ev.id])
            : 0;

        // each +10% on this item adds weight * 0.1 points to the final grade
        const pointsPerTenPercent = roundScore(weight * 0.1);
        const maxUpsidePoints = roundScore(
            ((100 - currentAssumedScore) * weight) / 100,
        );

        const acedScores = setHypotheticalScore(hypotheticalScores, ev.id, 100);
        const acedResult = simulateCourseGrade(
            evaluations,
            safeTarget,
            acedScores,
        );

        results.push({
            evaluationId: ev.id,
            title: ev.title,
            weight,
            currentAssumedScore,
            pointsPerTenPercent,
            maxUpsidePoints,
            projectedIfAced: acedResult.projectedGrade,
            reachesTargetIfAced:
                acedResult.projectedGrade !== null &&
                acedResult.projectedGrade >= safeTarget,
        });
    }

    results.sort((a, b) => {
        if (b.weight !== a.weight) return b.weight - a.weight;
        return b.maxUpsidePoints - a.maxUpsidePoints;
    });

    return results;
}
