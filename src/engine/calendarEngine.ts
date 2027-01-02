import type { Evaluation, Task } from "../types/models";

export interface CalendarDayCell {
    dateKey: string;
    year: number;
    monthIndex: number;
    dayOfMonth: number;
    dayOfWeek: number;
    inCurrentMonth: boolean;
    isToday: boolean;
}

const MONTH_NAMES_LONG = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

const MONTH_NAMES_SHORT = [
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

export function formatDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

// parse as local y/m/d so timezone offsets dont shift the date back a day
export function parseDateKey(dateKey: string): Date | null {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);

    // reject overflows like 2026-02-30 or 2026-02-29
    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        return null;
    }

    return date;
}

export function getTodayDateKey(now = new Date()): string {
    return formatDateKey(now);
}

export function addDaysToKey(dateKey: string, delta: number): string {
    const parsed = parseDateKey(dateKey);
    if (!parsed) return dateKey;
    parsed.setDate(parsed.getDate() + delta);
    return formatDateKey(parsed);
}

function makeCell(
    date: Date,
    activeMonthIndex: number,
    todayKey: string,
): CalendarDayCell {
    const dateKey = formatDateKey(date);
    return {
        dateKey,
        year: date.getFullYear(),
        monthIndex: date.getMonth(),
        dayOfMonth: date.getDate(),
        dayOfWeek: date.getDay(),
        inCurrentMonth: date.getMonth() === activeMonthIndex,
        isToday: dateKey === todayKey,
    };
}

export function buildMonthGrid(
    year: number,
    monthIndex: number,
    todayKey = getTodayDateKey(),
): CalendarDayCell[] {
    const firstOfMonth = new Date(year, monthIndex, 1);
    const startOffset = firstOfMonth.getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

    const cells: CalendarDayCell[] = [];
    for (let i = 0; i < totalCells; i++) {
        const cellDate = new Date(year, monthIndex, 1 - startOffset + i);
        cells.push(makeCell(cellDate, monthIndex, todayKey));
    }
    return cells;
}

export function buildWeekGrid(
    anchorDateKey: string,
    todayKey = getTodayDateKey(),
): CalendarDayCell[] {
    const anchor = parseDateKey(anchorDateKey) ?? new Date();
    const activeMonth = anchor.getMonth();
    const weekStart = new Date(
        anchor.getFullYear(),
        anchor.getMonth(),
        anchor.getDate() - anchor.getDay(),
    );

    const cells: CalendarDayCell[] = [];
    for (let i = 0; i < 7; i++) {
        const cellDate = new Date(
            weekStart.getFullYear(),
            weekStart.getMonth(),
            weekStart.getDate() + i,
        );
        cells.push(makeCell(cellDate, activeMonth, todayKey));
    }
    return cells;
}

export function shiftMonth(
    year: number,
    monthIndex: number,
    delta: number,
): { year: number; monthIndex: number } {
    const shifted = new Date(year, monthIndex + delta, 1);
    return {
        year: shifted.getFullYear(),
        monthIndex: shifted.getMonth(),
    };
}

export function shiftWeek(anchorDateKey: string, delta: number): string {
    return addDaysToKey(anchorDateKey, delta * 7);
}

export function formatMonthHeading(year: number, monthIndex: number): string {
    return `${MONTH_NAMES_LONG[monthIndex]} ${year}`;
}

export function formatWeekRangeHeading(weekCells: CalendarDayCell[]): string {
    if (weekCells.length === 0) return "";
    const first = weekCells[0];
    const last = weekCells[weekCells.length - 1];
    const startLabel = `${MONTH_NAMES_SHORT[first.monthIndex]} ${first.dayOfMonth}`;
    const endLabel = `${MONTH_NAMES_SHORT[last.monthIndex]} ${last.dayOfMonth}, ${last.year}`;
    return `${startLabel} - ${endLabel}`;
}
export type WorkloadSeverity = "none" | "light" | "moderate" | "crunch";

export interface DayWorkload {
    dateKey: string;
    activeTaskCount: number;
    completedTaskCount: number;
    activeMinutes: number;
    evaluationCount: number;
    upcomingExamWeight: number;
    tasks: Task[];
    evaluations: Evaluation[];
    severity: WorkloadSeverity;
}

export interface CrunchCluster {
    startDateKey: string;
    endDateKey: string;
    totalMinutes: number;
    totalExamWeight: number;
    examCount: number;
    summary: string;
}

function classifySeverity(
    activeMinutes: number,
    upcomingExamWeight: number,
    upcomingEvalCount: number,
    completedCount: number,
): WorkloadSeverity {
    if (
        activeMinutes >= 180 ||
        upcomingExamWeight >= 25 ||
        upcomingEvalCount >= 2 ||
        (activeMinutes >= 120 && upcomingExamWeight >= 15)
    ) {
        return "crunch";
    }
    if (activeMinutes >= 90 || upcomingExamWeight >= 15) {
        return "moderate";
    }
    if (activeMinutes > 0 || upcomingEvalCount > 0 || completedCount > 0) {
        return "light";
    }
    return "none";
}

export function buildDailyWorkloads(
    tasks: Task[],
    evaluations: Evaluation[],
): Record<string, DayWorkload> {
    const map: Record<string, DayWorkload> = {};

    const ensureDay = (dateKey: string): DayWorkload => {
        if (!map[dateKey]) {
            map[dateKey] = {
                dateKey,
                activeTaskCount: 0,
                completedTaskCount: 0,
                activeMinutes: 0,
                evaluationCount: 0,
                upcomingExamWeight: 0,
                tasks: [],
                evaluations: [],
                severity: "none",
            };
        }
        return map[dateKey];
    };

    for (const task of tasks) {
        if (!parseDateKey(task.dueDate)) continue;
        const day = ensureDay(task.dueDate);
        day.tasks.push(task);
        if (task.completed) {
            day.completedTaskCount += 1;
        } else {
            day.activeTaskCount += 1;
            day.activeMinutes += Math.max(
                0,
                task.estimatedMinutes - task.actualMinutes,
            );
        }
    }

    for (const ev of evaluations) {
        if (!parseDateKey(ev.dueDate)) continue;
        const day = ensureDay(ev.dueDate);
        day.evaluations.push(ev);
        day.evaluationCount += 1;
        if (ev.status !== "graded") {
            day.upcomingExamWeight += ev.weight;
        }
    }

    for (const day of Object.values(map)) {
        const upcomingEvals = day.evaluations.filter(
            (ev) => ev.status !== "graded",
        ).length;
        day.severity = classifySeverity(
            day.activeMinutes,
            day.upcomingExamWeight,
            upcomingEvals,
            day.completedTaskCount,
        );
    }

    return map;
}

export function detectCrunchClusters(
    cells: CalendarDayCell[],
    workloads: Record<string, DayWorkload>,
): CrunchCluster[] {
    const clusters: CrunchCluster[] = [];
    let i = 0;

    // scan consecutive crunch days first
    while (i < cells.length) {
        const w = workloads[cells[i].dateKey];
        if (!w || w.severity !== "crunch") {
            i++;
            continue;
        }

        let endIdx = i;
        let totalMinutes = w.activeMinutes;
        let totalExamWeight = w.upcomingExamWeight;
        let examCount = w.evaluations.filter((e) => e.status !== "graded").length;

        while (endIdx + 1 < cells.length) {
            const nextW = workloads[cells[endIdx + 1].dateKey];
            if (!nextW || nextW.severity !== "crunch") break;
            endIdx++;
            totalMinutes += nextW.activeMinutes;
            totalExamWeight += nextW.upcomingExamWeight;
            examCount += nextW.evaluations.filter(
                (e) => e.status !== "graded",
            ).length;
        }

        if (endIdx > i) {
            clusters.push({
                startDateKey: cells[i].dateKey,
                endDateKey: cells[endIdx].dateKey,
                totalMinutes,
                totalExamWeight,
                examCount,
                summary: `Back-to-back crunch days (${cells[i].dateKey} to ${cells[endIdx].dateKey}): ${totalMinutes}m due, ${totalExamWeight}% exam weight.`,
            });
        }

        i = endIdx + 1;
    }

    // also flag 3-day windows with 2+ upcoming exams totaling >= 30%
    if (clusters.length === 0) {
        for (let start = 0; start <= cells.length - 3; start++) {
            let examCount = 0;
            let totalExamWeight = 0;
            let totalMinutes = 0;
            for (let offset = 0; offset < 3; offset++) {
                const w = workloads[cells[start + offset].dateKey];
                if (!w) continue;
                examCount += w.evaluations.filter(
                    (e) => e.status !== "graded",
                ).length;
                totalExamWeight += w.upcomingExamWeight;
                totalMinutes += w.activeMinutes;
            }
            if (examCount >= 2 && totalExamWeight >= 30) {
                clusters.push({
                    startDateKey: cells[start].dateKey,
                    endDateKey: cells[start + 2].dateKey,
                    totalMinutes,
                    totalExamWeight,
                    examCount,
                    summary: `Heavy exam cluster (${cells[start].dateKey} to ${cells[start + 2].dateKey}): ${examCount} exams totaling ${totalExamWeight}% weight.`,
                });
                break;
            }
        }
    }

    return clusters;
}
