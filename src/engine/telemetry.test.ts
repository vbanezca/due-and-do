import { describe, expect, it } from "vitest";
import type { Course, Evaluation, FocusSession, Task } from "../types/models";
import {
    addLocalDays,
    buildHeatmapMatrix,
    buildHoursVsGradePoints,
    buildHourlyProductivity,
    buildWeeklyCourseBreakdown,
    calculateEstimationAccuracy,
    calculateInterruptionStats,
    calculateStudyStreaks,
    findPeakFocusWindow,
    toLocalDateKey,
} from "./telemetry";

function makeCourse(id: string, code: string, targetGrade = 85): Course {
    return {
        id,
        code,
        name: `Course ${code}`,
        color: "cerulean",
        targetGrade,
        createdAt: 1000,
    };
}

function makeSession(
    year: number,
    month: number,
    day: number,
    hour: number,
    actualMinutes: number,
    courseId = "c1",
    interruptions = 0,
): FocusSession {
    const startedAt = new Date(year, month - 1, day, hour, 0, 0).getTime();
    return {
        id: crypto.randomUUID(),
        taskId: "t1",
        courseId,
        goalNote: "Study",
        plannedMinutes: actualMinutes,
        actualMinutes,
        startedAt,
        endedAt: startedAt + actualMinutes * 60 * 1000,
        interruptions,
    };
}

describe("local date helpers", () => {
    it("formats late-night local timestamps without utc rollover", () => {
        const lateNight = new Date(2026, 9, 15, 23, 55, 0).getTime();
        expect(toLocalDateKey(lateNight)).toBe("2026-10-15");

        const nextDay = addLocalDays(new Date(2026, 9, 15, 23, 55, 0), 1);
        expect(toLocalDateKey(nextDay.getTime())).toBe("2026-10-16");
    });
});

describe("calculateStudyStreaks", () => {
    it("returns zeroes when there are no sessions", () => {
        expect(calculateStudyStreaks([])).toEqual({
            currentStreak: 0,
            longestStreak: 0,
            activeDays: 0,
        });
    });

    it("counts consecutive days ending today and tracks longest broken streak", () => {
        const now = new Date(2026, 9, 10, 14, 0, 0).getTime();
        const sessions: FocusSession[] = [
            // older 3-day streak: oct 2, 3, 4
            makeSession(2026, 10, 2, 10, 25),
            makeSession(2026, 10, 3, 10, 25),
            makeSession(2026, 10, 4, 10, 25),
            // current 2-day streak: oct 9, 10
            makeSession(2026, 10, 9, 18, 50),
            makeSession(2026, 10, 10, 9, 25),
        ];

        expect(calculateStudyStreaks(sessions, now)).toEqual({
            currentStreak: 2,
            longestStreak: 3,
            activeDays: 5,
        });
    });

    it("keeps streak alive when last session was yesterday", () => {
        const now = new Date(2026, 9, 10, 14, 0, 0).getTime();
        const sessions: FocusSession[] = [
            makeSession(2026, 10, 8, 12, 30),
            makeSession(2026, 10, 9, 12, 30),
        ];

        expect(calculateStudyStreaks(sessions, now).currentStreak).toBe(2);
    });
});

describe("buildHeatmapMatrix", () => {
    it("builds a 16x7 grid with 0..4 intensity levels", () => {
        const now = new Date(2026, 9, 10, 14, 0, 0).getTime();
        const sessions: FocusSession[] = [
            makeSession(2026, 10, 10, 10, 100),
            makeSession(2026, 10, 9, 10, 50),
            makeSession(2026, 10, 8, 10, 10),
        ];

        const matrix = buildHeatmapMatrix(sessions, 16, now);
        expect(matrix.weeks).toHaveLength(16);
        const allCells = matrix.weeks.flat();
        expect(allCells).toHaveLength(112);
        expect(matrix.maxMinutes).toBe(100);

        const oct10 = allCells.find((c) => c.dateKey === "2026-10-10");
        const oct9 = allCells.find((c) => c.dateKey === "2026-10-09");
        const oct8 = allCells.find((c) => c.dateKey === "2026-10-08");
        expect(oct10?.intensityLevel).toBe(4);
        expect(oct9?.intensityLevel).toBe(3);
        expect(oct8?.intensityLevel).toBe(1);
    });
});

describe("buildWeeklyCourseBreakdown", () => {
    it("groups sessions by week and course", () => {
        const now = new Date(2026, 9, 14, 14, 0, 0).getTime();
        const courses = [makeCourse("c1", "MATH-101"), makeCourse("c2", "CS-101")];
        const sessions: FocusSession[] = [
            makeSession(2026, 10, 12, 9, 60, "c1"),
            makeSession(2026, 10, 13, 9, 30, "c2"),
        ];

        const weeks = buildWeeklyCourseBreakdown(sessions, courses, 4, now);
        expect(weeks).toHaveLength(4);
        const latest = weeks[weeks.length - 1];
        expect(latest.totalMinutes).toBe(90);
        expect(latest.segments).toHaveLength(2);
    });
});

describe("calculateEstimationAccuracy", () => {
    it("calculates positive and negative bias without NaN on empty courses", () => {
        const courses = [makeCourse("c1", "CS-101"), makeCourse("c2", "HIST-101")];
        const tasks: Task[] = [
            {
                id: "t1",
                courseId: "c1",
                title: "Lab 1",
                dueDate: "2026-10-10",
                estimatedMinutes: 100,
                actualMinutes: 125,
                completed: true,
                createdAt: 1000,
            },
        ];

        const summary = calculateEstimationAccuracy(tasks, courses);
        expect(summary.overallBiasPercent).toBe(25);
        expect(summary.byCourse[0].biasPercent).toBe(25);
        expect(summary.byCourse[1].biasPercent).toBe(0);
        expect(Number.isNaN(summary.byCourse[1].biasPercent)).toBe(false);
    });
});

describe("hourly productivity and interruptions", () => {
    it("buckets sessions by hour and detects the peak window", () => {
        const sessions: FocusSession[] = [
            makeSession(2026, 10, 10, 20, 50, "c1", 0),
            makeSession(2026, 10, 10, 21, 50, "c1", 2),
            makeSession(2026, 10, 10, 9, 25, "c1", 0),
        ];

        const hourly = buildHourlyProductivity(sessions);
        expect(hourly).toHaveLength(24);
        expect(hourly[20].totalMinutes).toBe(50);
        expect(hourly[21].avgInterruptionsPerSession).toBe(2);
        expect(findPeakFocusWindow(hourly, 2)).toBe("8 PM - 10 PM");

        const stats = calculateInterruptionStats(sessions);
        expect(stats.totalInterruptions).toBe(2);
        expect(stats.cleanSessionRate).toBe(67);
    });
});

describe("buildHoursVsGradePoints", () => {
    it("combines study hours with weighted standing and handles ungraded courses", () => {
        const courses = [makeCourse("c1", "MATH-101"), makeCourse("c2", "ART-101")];
        const evals: Evaluation[] = [
            {
                id: "e1",
                courseId: "c1",
                title: "Midterm",
                weight: 50,
                dueDate: "2026-10-05",
                score: 92,
                status: "graded",
            },
        ];
        const sessions = [makeSession(2026, 10, 10, 10, 120, "c1")];

        const points = buildHoursVsGradePoints(courses, evals, sessions);
        expect(points[0].studyHours).toBe(2);
        expect(points[0].currentGrade).toBe(92);
        expect(points[0].quadrant).toBe("High Efficiency");
        expect(points[1].currentGrade).toBeNull();
        expect(points[1].quadrant).toBeNull();
    });
});
