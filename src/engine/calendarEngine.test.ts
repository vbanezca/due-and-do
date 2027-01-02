import { describe, expect, it } from "vitest";
import type { Evaluation, Task } from "../types/models";
import {
    buildDailyWorkloads,
    buildMonthGrid,
    buildWeekGrid,
    detectCrunchClusters,
    parseDateKey,
    shiftMonth,
} from "./calendarEngine";

function makeTask(
    id: string,
    dueDate: string,
    estimatedMinutes: number,
    completed = false,
): Task {
    return {
        id,
        courseId: "c1",
        title: `Task ${id}`,
        dueDate,
        estimatedMinutes,
        actualMinutes: 0,
        completed,
        createdAt: 1000,
    };
}

function makeEval(
    id: string,
    dueDate: string,
    weight: number,
    status: "upcoming" | "graded" = "upcoming",
): Evaluation {
    return {
        id,
        courseId: "c1",
        title: `Eval ${id}`,
        weight,
        dueDate,
        status,
    };
}

describe("parseDateKey and leap years", () => {
    it("accepts Feb 29 on leap years and rejects it on non-leap years", () => {
        expect(parseDateKey("2024-02-29")).not.toBeNull();
        expect(parseDateKey("2028-02-29")).not.toBeNull();
        expect(parseDateKey("2026-02-29")).toBeNull();
        expect(parseDateKey("not-a-date")).toBeNull();
    });

    it("includes Feb 29 in leap-year month grids", () => {
        const feb2028 = buildMonthGrid(2028, 1, "2028-02-15");
        expect(
            feb2028.some((c) => c.dateKey === "2028-02-29" && c.inCurrentMonth),
        ).toBe(true);

        const feb2026 = buildMonthGrid(2026, 1, "2026-02-15");
        expect(feb2026.some((c) => c.dateKey === "2026-02-29")).toBe(false);
    });
});

describe("year rollovers in month and week grids", () => {
    it("shifts across Dec -> Jan and Jan -> Dec cleanly", () => {
        expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex: 0 });
        expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, monthIndex: 11 });
    });

    it("builds a 7-day week straddling Dec 31 and Jan 1", () => {
        const week = buildWeekGrid("2026-12-31", "2026-12-31");
        expect(week).toHaveLength(7);
        expect(week[0].dateKey).toBe("2026-12-27");
        expect(week[6].dateKey).toBe("2027-01-02");
    });
});

describe("buildDailyWorkloads and detectCrunchClusters", () => {
    it("classifies light, moderate, and crunch days and ignores completed tasks for crunch", () => {
        const tasks = [
            makeTask("t1", "2026-10-05", 45, false),
            makeTask("t2", "2026-10-06", 100, false),
            makeTask("t3", "2026-10-07", 200, false),
            makeTask("t4", "2026-10-08", 240, true),
        ];
        const evals = [makeEval("e1", "2026-10-09", 30, "upcoming")];

        const workloads = buildDailyWorkloads(tasks, evals);
        expect(workloads["2026-10-05"].severity).toBe("light");
        expect(workloads["2026-10-06"].severity).toBe("moderate");
        expect(workloads["2026-10-07"].severity).toBe("crunch");
        expect(workloads["2026-10-08"].severity).toBe("light");
        expect(workloads["2026-10-09"].severity).toBe("crunch");
    });

    it("detects back-to-back crunch clusters and returns empty on calm months", () => {
        const cells = buildMonthGrid(2026, 9, "2026-10-01");
        expect(detectCrunchClusters(cells, {})).toEqual([]);

        const workloads = buildDailyWorkloads(
            [
                makeTask("t1", "2026-10-12", 190),
                makeTask("t2", "2026-10-13", 200),
            ],
            [],
        );

        const clusters = detectCrunchClusters(cells, workloads);
        expect(clusters).toHaveLength(1);
        expect(clusters[0].startDateKey).toBe("2026-10-12");
        expect(clusters[0].endDateKey).toBe("2026-10-13");
    });
});
