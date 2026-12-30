import { describe, expect, it } from "vitest";
import type { Task } from "../types/models";
import {
    getIncompleteBlockers,
    getNextRecurrenceDate,
    getSubtaskProgress,
    isTaskBlocked,
    wouldCreateCycle,
} from "./taskGraph";

function makeTask(
    overrides: Partial<Task> & { id: string; title: string },
): Task {
    return {
        courseId: "c1",
        dueDate: "2026-10-15",
        estimatedMinutes: 45,
        actualMinutes: 0,
        completed: false,
        createdAt: 1000,
        ...overrides,
    };
}

describe("wouldCreateCycle", () => {
    it("rejects self-blocking", () => {
        const tasks = [makeTask({ id: "a", title: "Task A" })];
        expect(wouldCreateCycle(tasks, "a", "a")).toBe(true);
    });

    it("detects a direct two-node cycle", () => {
        const tasks = [
            makeTask({ id: "a", title: "Task A", blockedByTaskIds: ["b"] }),
            makeTask({ id: "b", title: "Task B" }),
        ];

        // a depends on b, so making b depend on a would loop
        expect(wouldCreateCycle(tasks, "b", "a")).toBe(true);
    });

    it("detects a transitive three-node cycle", () => {
        const tasks = [
            makeTask({ id: "a", title: "Task A", blockedByTaskIds: ["b"] }),
            makeTask({ id: "b", title: "Task B", blockedByTaskIds: ["c"] }),
            makeTask({ id: "c", title: "Task C" }),
        ];

        expect(wouldCreateCycle(tasks, "c", "a")).toBe(true);
    });

    it("allows valid non-cyclic chains and diamond dependencies", () => {
        const tasks = [
            makeTask({
                id: "a",
                title: "Final draft",
                blockedByTaskIds: ["b", "c"],
            }),
            makeTask({ id: "b", title: "Part 1", blockedByTaskIds: ["d"] }),
            makeTask({ id: "c", title: "Part 2" }),
            makeTask({ id: "d", title: "Research notes" }),
        ];

        // c -> d completes a diamond (a -> b -> d and a -> c -> d), which is valid
        expect(wouldCreateCycle(tasks, "c", "d")).toBe(false);
    });
});

describe("isTaskBlocked and getIncompleteBlockers", () => {
    it("reports blocked while prerequisite is active and unblocks once completed", () => {
        const prereq = makeTask({ id: "p1", title: "Read Chapter 4" });
        const main = makeTask({
            id: "t1",
            title: "Problem Set 4",
            blockedByTaskIds: ["p1"],
        });

        expect(isTaskBlocked(main, [prereq, main])).toBe(true);
        expect(getIncompleteBlockers(main, [prereq, main])).toHaveLength(1);

        prereq.completed = true;
        expect(isTaskBlocked(main, [prereq, main])).toBe(false);
        expect(getIncompleteBlockers(main, [prereq, main])).toHaveLength(0);
    });

    it("ignores missing or deleted blocker ids", () => {
        const main = makeTask({
            id: "t1",
            title: "Lab report",
            blockedByTaskIds: ["deleted-id"],
        });

        expect(isTaskBlocked(main, [main])).toBe(false);
        expect(getIncompleteBlockers(main, [main])).toEqual([]);
    });
});

describe("getNextRecurrenceDate", () => {
    it("advances weekly, biweekly, and custom intervals", () => {
        expect(
            getNextRecurrenceDate("2026-10-01", { frequency: "weekly" }),
        ).toBe("2026-10-08");

        expect(
            getNextRecurrenceDate("2026-10-01", { frequency: "biweekly" }),
        ).toBe("2026-10-15");

        expect(
            getNextRecurrenceDate("2026-10-01", {
                frequency: "custom",
                intervalDays: 3,
            }),
        ).toBe("2026-10-04");

        expect(
            getNextRecurrenceDate("2026-10-01", {
                frequency: "custom",
                intervalDays: 10,
            }),
        ).toBe("2026-10-11");

        // invalid custom interval falls back safely to 7 days
        expect(
            getNextRecurrenceDate("2026-10-01", {
                frequency: "custom",
                intervalDays: 0,
            }),
        ).toBe("2026-10-08");
    });

    it("handles month-end, year-end, and leap-year rollovers cleanly", () => {
        expect(
            getNextRecurrenceDate("2026-01-29", { frequency: "weekly" }),
        ).toBe("2026-02-05");

        expect(
            getNextRecurrenceDate("2026-12-28", { frequency: "weekly" }),
        ).toBe("2027-01-04");

        // 2028 is a leap year (feb has 29 days)
        expect(
            getNextRecurrenceDate("2028-02-25", { frequency: "weekly" }),
        ).toBe("2028-03-03");
    });
});

describe("getSubtaskProgress", () => {
    it("counts completed subtasks accurately", () => {
        const empty = makeTask({ id: "t1", title: "No steps" });
        expect(getSubtaskProgress(empty)).toEqual({ done: 0, total: 0 });

        const partial = makeTask({
            id: "t2",
            title: "Essay",
            subtasks: [
                { id: "s1", title: "Outline", done: true },
                { id: "s2", title: "Draft", done: true },
                { id: "s3", title: "Citations", done: false },
                { id: "s4", title: "Proofread", done: false },
            ],
        });
        expect(getSubtaskProgress(partial)).toEqual({ done: 2, total: 4 });

        const finished = makeTask({
            id: "t3",
            title: "Lab",
            subtasks: [
                { id: "s1", title: "Run script", done: true },
                { id: "s2", title: "Plot graph", done: true },
            ],
        });
        expect(getSubtaskProgress(finished)).toEqual({ done: 2, total: 2 });
    });
});
