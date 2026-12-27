import { describe, expect, it } from "vitest";
import { calculateCourseStanding } from "./gradeMath";
import type { Evaluation } from "../types/models";

describe("gradeMath", () => {
    it("returns null grade and 100% remaining when there are no evaluations", () => {
        const result = calculateCourseStanding([]);
        expect(result.currentGrade).toBeNull();
        expect(result.remainingWeight).toBe(100);
    });

    it("calculates weighted average from graded evaluations only", () => {
        const evals: Evaluation[] = [
            {
                id: "e1",
                courseId: "c1",
                title: "Quiz 1",
                weight: 20,
                dueDate: "2026-10-01",
                score: 80,
                status: "graded",
            },
            {
                id: "e2",
                courseId: "c1",
                title: "Midterm",
                weight: 30,
                dueDate: "2026-10-15",
                score: 90,
                status: "graded",
            },
            {
                id: "e3",
                courseId: "c1",
                title: "Final",
                weight: 50,
                dueDate: "2026-12-10",
                status: "upcoming",
            },
        ];

        // (80*20 + 90*30) / 50 = 4300 / 50 = 86
        const result = calculateCourseStanding(evals);
        expect(result.currentGrade).toBeCloseTo(86, 1);
        expect(result.remainingWeight).toBe(50);
    });

    it("returns null grade if all evaluations are still ungraded", () => {
        const evals: Evaluation[] = [
            {
                id: "e1",
                courseId: "c1",
                title: "Essay",
                weight: 25,
                dueDate: "2026-11-01",
                status: "upcoming",
            },
        ];

        const result = calculateCourseStanding(evals);
        expect(result.currentGrade).toBeNull();
        expect(result.remainingWeight).toBe(100);
    });
});
