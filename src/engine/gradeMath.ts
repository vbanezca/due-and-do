import type { Evaluation } from "../types/models";

export interface CourseStanding{
    currentGrade: number | null;
    gradedWeight: number;
    remainingWeight: number;
}

export function calculateCourseStanding(evaluations: Evaluation[]):CourseStanding{
    const graded = evaluations.filter(
    (ev) => ev.status === "graded" && ev.score !== undefined
    );
    const gradedWeight = graded.reduce((sum, ev) => sum + ev.weight, 0);
    if(gradedWeight === 0){
        return {
            currentGrade:null,
            gradedWeight: 0,
            remainingWeight: 100
        }
    } else{
    let accumulated =  graded.reduce((sum, ev) => sum + (ev.score ?? 0) * ev.weight, 0);

    return {
        currentGrade: accumulated / gradedWeight,
        gradedWeight: gradedWeight,
        remainingWeight: Math.max(0,100 - gradedWeight)
    }
    }
}


export function getTotalAssignedWeight(evaluations: Evaluation[]): number {
    return  evaluations.reduce((sum, ev) => sum + ev.weight, 0);
}