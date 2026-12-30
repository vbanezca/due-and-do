import type { RecurrenceRule, Task } from "../types/models";

// dfs check so tasks cant block each other in a loop
export function wouldCreateCycle(
    tasks: Task[],
    taskId: string,
    candidateBlockerId: string,
): boolean {
    if (taskId === candidateBlockerId) return true;

    const visited = new Set<string>();
    const stack: string[] = [candidateBlockerId];

    while (stack.length > 0) {
        const currentId = stack.pop()!;
        if (currentId === taskId) return true;
        if (visited.has(currentId)) continue;
        visited.add(currentId);

        const currentTask = tasks.find((t) => t.id === currentId);
        if (!currentTask || !currentTask.blockedByTaskIds) continue;

        for (const nextId of currentTask.blockedByTaskIds) {
            if (!visited.has(nextId)) {
                stack.push(nextId);
            }
        }
    }

    return false;
}

export function getIncompleteBlockers(task: Task, allTasks: Task[]): Task[] {
    if (!task.blockedByTaskIds || task.blockedByTaskIds.length === 0) {
        return [];
    }

    const activeBlockers: Task[] = [];
    for (const blockerId of task.blockedByTaskIds) {
        const blocker = allTasks.find((t) => t.id === blockerId);
        if (blocker && !blocker.completed) {
            activeBlockers.push(blocker);
        }
    }
    return activeBlockers;
}

export function isTaskBlocked(task: Task, allTasks: Task[]): boolean {
    return getIncompleteBlockers(task, allTasks).length > 0;
}

export function getSubtaskProgress(task: Task): { done: number; total: number } {
    const list = task.subtasks ?? [];
    const done = list.filter((sub) => sub.done).length;
    return { done, total: list.length };
}

// use local year/month/day to avoid utc off-by-one shifts on date strings
export function getNextRecurrenceDate(
    dueDateStr: string,
    rule: RecurrenceRule,
): string {
    const parts = dueDateStr.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return dueDateStr;
    }

    let daysToAdd = 7;
    if (rule.frequency === "biweekly") {
        daysToAdd = 14;
    } else if (rule.frequency === "custom") {
        daysToAdd =
            rule.intervalDays && rule.intervalDays > 0
                ? Math.floor(rule.intervalDays)
                : 7;
}

    const date = new Date(parts[0], parts[1] - 1, parts[2]);
    date.setDate(date.getDate() + daysToAdd);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}
})