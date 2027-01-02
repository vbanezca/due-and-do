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
