import type { Evaluation, Task } from "../types/models";

export interface TaskROI {
    score: number;
    reasons: string[];
}

export interface RankedTask {
    task: Task;
    roi: TaskROI;
}

export function getDaysUntilDue(dueDateStr: string): number {
    return Math.ceil((new Date(dueDateStr).getTime() - Date.now())/(1000 * 60 * 60 * 24));
}

export function calculateTaskROI(task:Task, evaluations:Evaluation[]): TaskROI {
    const linkedEval = evaluations.find((ev) => ev.id === task.evaluationId);
    const weight = linkedEval ? linkedEval.weight : 5;
    const daysUntilDue = getDaysUntilDue(task.dueDate);
    const remainingMinutes = Math.max(0,task.estimatedMinutes - task.actualMinutes);
    let score = (weight * 1.5) + (100 / Math.max(1, daysUntilDue)) + (remainingMinutes / 30);
    const reasons: string[] = [];
    if(linkedEval) {
        reasons.push(`Worth ${weight}% of grade`);
    }
    if (daysUntilDue < 0) {
        score += 50;
        reasons.push(`Overdue by ${Math.abs(daysUntilDue)} day(s)`);
    }else if(daysUntilDue === 0){
        reasons.push(`Due today`);
    }else {
        reasons.push(`Due in ${daysUntilDue} day(s)`);
    }
    if (remainingMinutes > 0){
        reasons.push(`${remainingMinutes} minutes left`);
    }
    return {
        score,
        reasons
    }
} 

export function rankTasksByROI(tasks: Task[], evaluations: Evaluation[]): RankedTask[]{
return tasks.filter((task) => !task.completed)
    .map((task) => ({task, roi: calculateTaskROI(task, evaluations)}))
    .sort((a, b) => b.roi.score - a.roi.score);
}