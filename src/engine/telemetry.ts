import type { Course, Evaluation, FocusSession, Task } from "../types/models";
import { calculateCourseStanding } from "./gradeMath";

export type TimeframeKey = "7d" | "30d" | "term";

export interface StreakSummary {
    currentStreak: number;
    longestStreak: number;
    activeDays: number;
}

export interface DailyTotal {
    dateKey: string;
    minutes: number;
    sessions: number;
}

export interface WeeklyCourseSegment {
    courseId: string;
    code: string;
    color: string;
    minutes: number;
}

export interface WeeklyCourseBreakdown {
    weekStartKey: string;
    label: string;
    totalMinutes: number;
    segments: WeeklyCourseSegment[];
}

export interface HeatmapCell {
    dateKey: string;
    minutes: number;
    sessions: number;
    intensityLevel: 0 | 1 | 2 | 3 | 4;
    isFuture: boolean;
}

export interface HeatmapMonthLabel {
    weekIndex: number;
    label: string;
}

export interface HeatmapMatrix {
    weeks: HeatmapCell[][];
    monthLabels: HeatmapMonthLabel[];
    maxMinutes: number;
}

const MONTH_NAMES = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
];

// use local year/month/day so late night sessions dont jump to tomorrow in utc
export function toLocalDateKey(timestampMs: number): string {
    const d = new Date(timestampMs);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

export function addLocalDays(date: Date, delta: number): Date {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next.setDate(next.getDate() + delta);
    return next;
}

function parseDateKeyLocal(dateKey: string): Date {
    const parts = dateKey.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatShortMonthDay(date: Date): string {
    return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}`;
}

export function filterSessionsByTimeframe(
    sessions: FocusSession[],
    timeframe: TimeframeKey,
    now = Date.now(),
): FocusSession[] {
    const logged = sessions.filter((s) => s.actualMinutes > 0);
    if (timeframe === "term") return logged;

    const days = timeframe === "7d" ? 7 : 30;
    const today = new Date(now);
    const cutoff = addLocalDays(today, -(days - 1));
    const cutoffKey = toLocalDateKey(cutoff.getTime());

    return logged.filter((s) => toLocalDateKey(s.startedAt) >= cutoffKey);
}

export function calculateStudyStreaks(
    sessions: FocusSession[],
    now = Date.now(),
): StreakSummary {
    const activeSet = new Set<string>();
    for (const s of sessions) {
        if (s.actualMinutes > 0) {
            activeSet.add(toLocalDateKey(s.startedAt));
        }
    }

    if (activeSet.size === 0) {
        return { currentStreak: 0, longestStreak: 0, activeDays: 0 };
    }

    const sortedKeys = [...activeSet].sort();
    let longestStreak = 1;
    let run = 1;

    for (let i = 1; i < sortedKeys.length; i++) {
        const prevDate = parseDateKeyLocal(sortedKeys[i - 1]);
        const expectedNextKey = toLocalDateKey(addLocalDays(prevDate, 1).getTime());
        if (sortedKeys[i] === expectedNextKey) {
            run += 1;
            if (run > longestStreak) longestStreak = run;
        } else {
            run = 1;
        }
    }

    // current streak stays alive if user studied today or yesterday
    const today = new Date(now);
    const todayKey = toLocalDateKey(today.getTime());
    const yesterdayKey = toLocalDateKey(addLocalDays(today, -1).getTime());

    let cursor: Date | null = null;
    if (activeSet.has(todayKey)) {
        cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    } else if (activeSet.has(yesterdayKey)) {
        cursor = addLocalDays(today, -1);
    }

    let currentStreak = 0;
    while (cursor !== null) {
        const key = toLocalDateKey(cursor.getTime());
        if (!activeSet.has(key)) break;
        currentStreak += 1;
        cursor = addLocalDays(cursor, -1);
    }

    return {
        currentStreak,
        longestStreak,
        activeDays: activeSet.size,
    };
}

export function buildDailyTotals(
    sessions: FocusSession[],
    days = 14,
    now = Date.now(),
): DailyTotal[] {
    const byDay = new Map<string, { minutes: number; sessions: number }>();
    for (const s of sessions) {
        if (s.actualMinutes <= 0) continue;
        const key = toLocalDateKey(s.startedAt);
        const prev = byDay.get(key) ?? { minutes: 0, sessions: 0 };
        byDay.set(key, {
            minutes: prev.minutes + s.actualMinutes,
            sessions: prev.sessions + 1,
        });
    }

    const today = new Date(now);
    const result: DailyTotal[] = [];
    for (let offset = days - 1; offset >= 0; offset--) {
        const d = addLocalDays(today, -offset);
        const dateKey = toLocalDateKey(d.getTime());
        const entry = byDay.get(dateKey) ?? { minutes: 0, sessions: 0 };
        result.push({
            dateKey,
            minutes: entry.minutes,
            sessions: entry.sessions,
        });
    }
    return result;
}

export function buildWeeklyCourseBreakdown(
    sessions: FocusSession[],
    courses: Course[],
    weeks = 8,
    now = Date.now(),
): WeeklyCourseBreakdown[] {
    const today = new Date(now);
    const currentWeekStart = addLocalDays(today, -today.getDay());

    const weekBuckets: WeeklyCourseBreakdown[] = [];
    const weekIndexByKey = new Map<string, number>();

    for (let i = weeks - 1; i >= 0; i--) {
        const weekStart = addLocalDays(currentWeekStart, -i * 7);
        const weekStartKey = toLocalDateKey(weekStart.getTime());
        weekIndexByKey.set(weekStartKey, weekBuckets.length);
        weekBuckets.push({
            weekStartKey,
            label: formatShortMonthDay(weekStart),
            totalMinutes: 0,
            segments: [],
        });
    }

    const courseMap = new Map<string, Course>();
    for (const c of courses) {
        courseMap.set(c.id, c);
    }

    const minutesByWeekCourse = new Map<string, Map<string, number>>();
    for (const s of sessions) {
        if (s.actualMinutes <= 0) continue;
        const d = new Date(s.startedAt);
        const weekStart = addLocalDays(d, -d.getDay());
        const weekKey = toLocalDateKey(weekStart.getTime());
        if (!weekIndexByKey.has(weekKey)) continue;

        let perCourse = minutesByWeekCourse.get(weekKey);
        if (!perCourse) {
            perCourse = new Map<string, number>();
            minutesByWeekCourse.set(weekKey, perCourse);
        }
        perCourse.set(
            s.courseId,
            (perCourse.get(s.courseId) ?? 0) + s.actualMinutes,
        );
    }

    for (const bucket of weekBuckets) {
        const perCourse = minutesByWeekCourse.get(bucket.weekStartKey);
        if (!perCourse) continue;

        let total = 0;
        const segments: WeeklyCourseSegment[] = [];
        for (const c of courses) {
            const mins = perCourse.get(c.id) ?? 0;
            if (mins > 0) {
                total += mins;
                segments.push({
                    courseId: c.id,
                    code: c.code,
                    color: c.color,
                    minutes: mins,
                });
            }
        }
        bucket.totalMinutes = total;
        bucket.segments = segments;
    }

    return weekBuckets;
}

// 16 weeks x 7 days (sunday=0 to saturday=6)
export function buildHeatmapMatrix(
    sessions: FocusSession[],
    weeks = 16,
    now = Date.now(),
): HeatmapMatrix {
    const byDay = new Map<string, { minutes: number; sessions: number }>();
    for (const s of sessions) {
        if (s.actualMinutes <= 0) continue;
        const key = toLocalDateKey(s.startedAt);
        const prev = byDay.get(key) ?? { minutes: 0, sessions: 0 };
        byDay.set(key, {
            minutes: prev.minutes + s.actualMinutes,
            sessions: prev.sessions + 1,
        });
    }

    const today = new Date(now);
    const todayKey = toLocalDateKey(today.getTime());
    const currentWeekStart = addLocalDays(today, -today.getDay());
    const gridStart = addLocalDays(currentWeekStart, -(weeks - 1) * 7);

    let maxMinutes = 0;
    const rawWeeks: Array<
        Array<{ dateKey: string; minutes: number; sessions: number; isFuture: boolean; month: number }>
    > = [];

    for (let w = 0; w < weeks; w++) {
        const weekCells = [];
        for (let day = 0; day < 7; day++) {
            const cellDate = addLocalDays(gridStart, w * 7 + day);
            const dateKey = toLocalDateKey(cellDate.getTime());
            const isFuture = dateKey > todayKey;
            const entry = isFuture
                ? { minutes: 0, sessions: 0 }
                : (byDay.get(dateKey) ?? { minutes: 0, sessions: 0 });

            if (entry.minutes > maxMinutes) {
                maxMinutes = entry.minutes;
            }

            weekCells.push({
                dateKey,
                minutes: entry.minutes,
                sessions: entry.sessions,
                isFuture,
                month: cellDate.getMonth(),
            });
        }
        rawWeeks.push(weekCells);
    }

    const monthLabels: HeatmapMonthLabel[] = [];
    let lastMonth = -1;
    const grid: HeatmapCell[][] = rawWeeks.map((weekCells, weekIndex) => {
        const firstMonth = weekCells[0].month;
        if (firstMonth !== lastMonth) {
            monthLabels.push({
                weekIndex,
                label: MONTH_NAMES[firstMonth],
            });
            lastMonth = firstMonth;
        }

        return weekCells.map((cell) => {
            let intensityLevel: 0 | 1 | 2 | 3 | 4 = 0;
            if (!cell.isFuture && cell.minutes > 0 && maxMinutes > 0) {
                const ratio = cell.minutes / maxMinutes;
                if (ratio >= 0.75) intensityLevel = 4;
                else if (ratio >= 0.5) intensityLevel = 3;
                else if (ratio >= 0.25) intensityLevel = 2;
                else intensityLevel = 1;
            }

            return {
                dateKey: cell.dateKey,
                minutes: cell.minutes,
                sessions: cell.sessions,
                intensityLevel,
                isFuture: cell.isFuture,
            };
        });
    });

    return { weeks: grid, monthLabels, maxMinutes };
}
export interface CourseEstimationStats {
    courseId: string;
    code: string;
    name: string;
    estimatedMinutes: number;
    actualMinutes: number;
    biasPercent: number;
    sampleCount: number;
}

export interface EstimationAccuracySummary {
    overallEstimatedMinutes: number;
    overallActualMinutes: number;
    overallBiasPercent: number | null;
    sampleCount: number;
    byCourse: CourseEstimationStats[];
}

export interface HourlyBucket {
    hour: number;
    totalMinutes: number;
    sessionCount: number;
    totalInterruptions: number;
    avgInterruptionsPerSession: number;
}

export interface InterruptionStats {
    totalInterruptions: number;
    avgPerSession: number;
    cleanSessionRate: number;
}

export type EfficiencyQuadrant =
    | "High Efficiency"
    | "Heavy Effort"
    | "Light & Strong"
    | "Needs Focus";

export interface HoursVsGradePoint {
    courseId: string;
    code: string;
    name: string;
    color: string;
    studyHours: number;
    currentGrade: number | null;
    targetGrade: number;
    gradedWeight: number;
    quadrant: EfficiencyQuadrant | null;
}

function roundOneDecimal(value: number): number {
    return Math.round(value * 10) / 10;
}

function computeBiasPercent(estimated: number, actual: number): number {
    if (estimated <= 0) return 0;
    return roundOneDecimal(((actual - estimated) / estimated) * 100);
}

export function calculateEstimationAccuracy(
    tasks: Task[],
    courses: Course[],
): EstimationAccuracySummary {
    const loggedTasks = tasks.filter(
        (t) => t.estimatedMinutes > 0 && t.actualMinutes > 0,
    );

    let overallEstimatedMinutes = 0;
    let overallActualMinutes = 0;
    for (const t of loggedTasks) {
        overallEstimatedMinutes += t.estimatedMinutes;
        overallActualMinutes += t.actualMinutes;
    }

    const overallBiasPercent =
        loggedTasks.length > 0 && overallEstimatedMinutes > 0
            ? computeBiasPercent(overallEstimatedMinutes, overallActualMinutes)
            : null;

    const byCourse: CourseEstimationStats[] = courses.map((c) => {
        const courseTasks = loggedTasks.filter((t) => t.courseId === c.id);
        const est = courseTasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);
        const act = courseTasks.reduce((sum, t) => sum + t.actualMinutes, 0);
        return {
            courseId: c.id,
            code: c.code,
            name: c.name,
            estimatedMinutes: est,
            actualMinutes: act,
            biasPercent: courseTasks.length > 0 ? computeBiasPercent(est, act) : 0,
            sampleCount: courseTasks.length,
        };
    });

    return {
        overallEstimatedMinutes,
        overallActualMinutes,
        overallBiasPercent,
        sampleCount: loggedTasks.length,
        byCourse,
    };
}

export function buildHourlyProductivity(
    sessions: FocusSession[],
): HourlyBucket[] {
    const buckets: HourlyBucket[] = [];
    for (let h = 0; h < 24; h++) {
        buckets.push({
            hour: h,
            totalMinutes: 0,
            sessionCount: 0,
            totalInterruptions: 0,
            avgInterruptionsPerSession: 0,
        });
    }

    for (const s of sessions) {
        if (s.actualMinutes <= 0) continue;
        const hour = new Date(s.startedAt).getHours();
        const bucket = buckets[hour];
        bucket.totalMinutes += s.actualMinutes;
        bucket.sessionCount += 1;
        bucket.totalInterruptions += s.interruptions;
    }

    for (const b of buckets) {
        b.avgInterruptionsPerSession =
            b.sessionCount > 0
                ? roundOneDecimal(b.totalInterruptions / b.sessionCount)
                : 0;
    }

    return buckets;
}

function formatHourShort(hour24: number): string {
    const h = ((hour24 % 24) + 24) % 24;
    if (h === 0) return "12 AM";
    if (h === 12) return "12 PM";
    return h < 12 ? `${h} AM` : `${h - 12} PM`;
}

export function findPeakFocusWindow(
    hourlyBuckets: HourlyBucket[],
    windowHours = 2,
): string | null {
    const total = hourlyBuckets.reduce((sum, b) => sum + b.totalMinutes, 0);
    if (total === 0 || hourlyBuckets.length < 24) return null;

    let bestStart = 0;
    let bestMinutes = -1;

    for (let start = 0; start < 24; start++) {
        let sum = 0;
        for (let offset = 0; offset < windowHours; offset++) {
            sum += hourlyBuckets[(start + offset) % 24].totalMinutes;
        }
        if (sum > bestMinutes) {
            bestMinutes = sum;
            bestStart = start;
        }
    }

    if (bestMinutes <= 0) return null;
    return `${formatHourShort(bestStart)} - ${formatHourShort(bestStart + windowHours)}`;
}

export function calculateInterruptionStats(
    sessions: FocusSession[],
): InterruptionStats {
    const logged = sessions.filter((s) => s.actualMinutes > 0);
    if (logged.length === 0) {
        return {
            totalInterruptions: 0,
            avgPerSession: 0,
            cleanSessionRate: 0,
        };
    }

    let totalInterruptions = 0;
    let cleanCount = 0;
    for (const s of logged) {
        totalInterruptions += s.interruptions;
        if (s.interruptions === 0) cleanCount += 1;
    }

    return {
        totalInterruptions,
        avgPerSession: roundOneDecimal(totalInterruptions / logged.length),
        cleanSessionRate: Math.round((cleanCount / logged.length) * 100),
    };
}

export function buildHoursVsGradePoints(
    courses: Course[],
    evaluations: Evaluation[],
    sessions: FocusSession[],
): HoursVsGradePoint[] {
    const minutesByCourse = new Map<string, number>();
    for (const s of sessions) {
        if (s.actualMinutes <= 0) continue;
        minutesByCourse.set(
            s.courseId,
            (minutesByCourse.get(s.courseId) ?? 0) + s.actualMinutes,
        );
    }

    const rawPoints = courses.map((course) => {
        const courseEvals = evaluations.filter(
            (ev) => ev.courseId === course.id,
        );
        const standing = calculateCourseStanding(courseEvals);
        const studyHours = roundOneDecimal(
            (minutesByCourse.get(course.id) ?? 0) / 60,
        );

        return {
            courseId: course.id,
            code: course.code,
            name: course.name,
            color: course.color,
            studyHours,
            currentGrade:
                standing.currentGrade !== null
                    ? roundOneDecimal(standing.currentGrade)
                    : null,
            targetGrade: course.targetGrade,
            gradedWeight: standing.gradedWeight,
        };
    });

    const gradedPoints = rawPoints.filter((p) => p.currentGrade !== null);
    const avgHours =
        gradedPoints.length > 0
            ? gradedPoints.reduce((sum, p) => sum + p.studyHours, 0) /
              gradedPoints.length
            : 0;

    return rawPoints.map((p) => {
        let quadrant: EfficiencyQuadrant | null = null;
        if (p.currentGrade !== null) {
            const highGrade = p.currentGrade >= 80;
            const highHours = p.studyHours >= avgHours;
            if (highGrade && !highHours) quadrant = "Light & Strong";
            else if (highGrade && highHours) quadrant = "High Efficiency";
            else if (!highGrade && highHours) quadrant = "Heavy Effort";
            else quadrant = "Needs Focus";
        }
        return { ...p, quadrant };
    });
}
