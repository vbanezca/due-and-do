import type { Course, Evaluation, FocusSession, Task } from "../types/models";
import { calculateCourseStanding } from "../engine/gradeMath";
import {
    calculateEstimationAccuracy,
    toLocalDateKey,
} from "../engine/telemetry";

export function escapeCsvCell(
    value: string | number | boolean | null | undefined,
): string {
    if (value === null || value === undefined) return "";
    const str = String(value);
    if (
        str.includes(",") ||
        str.includes('"') ||
        str.includes("\n") ||
        str.includes("\r")
    ) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function toCsvRow(
    cells: Array<string | number | boolean | null | undefined>,
): string {
    return cells.map(escapeCsvCell).join(",");
}

export function buildFocusSessionsCsv(
    sessions: FocusSession[],
    courses: Course[],
    tasks: Task[],
): string {
    const header = toCsvRow([
        "Date",
        "Course Code",
        "Course Name",
        "Task",
        "Goal Note",
        "Planned Minutes",
        "Actual Minutes",
        "Interruptions",
        "Completed",
    ]);

    const rows = sessions.map((s) => {
        const course = courses.find((c) => c.id === s.courseId);
        const task = tasks.find((t) => t.id === s.taskId);
        return toCsvRow([
            toLocalDateKey(s.startedAt),
            course?.code ?? "",
            course?.name ?? "",
            task?.title ?? "",
            s.goalNote,
            s.plannedMinutes,
            s.actualMinutes,
            s.interruptions,
            task ? task.completed : false,
        ]);
    });

    return [header, ...rows].join("\n");
}

export function buildCourseSummaryCsv(
    courses: Course[],
    evaluations: Evaluation[],
    tasks: Task[],
    sessions: FocusSession[],
): string {
    const header = toCsvRow([
        "Course Code",
        "Course Name",
        "Current Grade (%)",
        "Target Grade (%)",
        "Graded Weight (%)",
        "Total Study Hours",
        "Completed Tasks",
        "Total Tasks",
        "Estimation Bias (%)",
    ]);

    const est = calculateEstimationAccuracy(tasks, courses);

    const rows = courses.map((course) => {
        const courseEvals = evaluations.filter(
            (ev) => ev.courseId === course.id,
        );
        const standing = calculateCourseStanding(courseEvals);
        const courseTasks = tasks.filter((t) => t.courseId === course.id);
        const completedCount = courseTasks.filter((t) => t.completed).length;
        const studyMinutes = sessions
            .filter((s) => s.courseId === course.id && s.actualMinutes > 0)
            .reduce((sum, s) => sum + s.actualMinutes, 0);
        const studyHours = Math.round((studyMinutes / 60) * 10) / 10;
        const courseEst = est.byCourse.find((b) => b.courseId === course.id);

        return toCsvRow([
            course.code,
            course.name,
            standing.currentGrade !== null
                ? Math.round(standing.currentGrade * 10) / 10
                : "",
            course.targetGrade,
            standing.gradedWeight,
            studyHours,
            completedCount,
            courseTasks.length,
            courseEst && courseEst.sampleCount > 0 ? courseEst.biasPercent : "",
        ]);
    });

    return [header, ...rows].join("\n");
}

export function downloadCsvFile(filename: string, csvContent: string): void {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}
