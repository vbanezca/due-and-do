import { describe, expect, it } from "vitest";
import { rankTasksByROI } from "./priorityEngine";
import type { Evaluation, Task } from "../types/models";

describe("priorityEngine", () => {
    const evals: Evaluation[] = [
        {
            id: "ev-big",
            courseId: "c1",
            title: "Final Exam",
            weight: 40,
            dueDate: "2026-12-30",
            status: "upcoming",
        },
        {
            id: "ev-small",
            courseId: "c1",
            title: "Homework",
            weight: 5,
            dueDate: "2026-12-30",
            status: "upcoming",
        },
    ];

    it("ranks higher-weight tasks ahead of lower-weight tasks with the same due date", () => {
        const tasks: Task[] = [
            {
                id: "t-small",
                courseId: "c1",
                evaluationId: "ev-small",
                title: "Small homework",
                dueDate: "2026-12-30",
                estimatedMinutes: 60,
                actualMinutes: 0,
                completed: false,
                createdAt: 1000,
            },
            {
                id: "t-big",
                courseId: "c1",
                evaluationId: "ev-big",
                title: "Study for final",
                dueDate: "2026-12-30",
                estimatedMinutes: 60,
                actualMinutes: 0,
                completed: false,
                createdAt: 1000,
            },
        ];

        const ranked = rankTasksByROI(tasks, evals);
        expect(ranked[0].task.id).toBe("t-big");
    });

    it("excludes completed tasks from the ranked list", () => {
        const tasks: Task[] = [
            {
                id: "t-done",
                courseId: "c1",
                evaluationId: "ev-big",
                title: "Already finished",
                dueDate: "2026-12-28",
                estimatedMinutes: 30,
                actualMinutes: 30,
                completed: true,
                createdAt: 1000,
            },
            {
                id: "t-active",
                courseId: "c1",
                evaluationId: "ev-small",
                title: "Still active",
                dueDate: "2026-12-30",
                estimatedMinutes: 30,
                actualMinutes: 0,
                completed: false,
                createdAt: 1000,
            },
        ];

        const ranked = rankTasksByROI(tasks, evals);
        expect(ranked).toHaveLength(1);
        expect(ranked[0].task.id).toBe("t-active");
    });
});
