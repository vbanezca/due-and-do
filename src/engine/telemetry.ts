import type { Course, FocusSession } from "../types/models";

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
