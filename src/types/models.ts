export interface Course {
    id: string;
    code: string;
    name: string;
    color: string;
    targetGrade: number;
    createdAt: number;
}

export interface Evaluation {
    id: string;
    courseId: string;
    title: string;
    weight: number; //percentage ex. 20 is 20%
    dueDate: string;
    score?: number;
    status: "upcoming" | "in_progress" | "graded";
}
export interface Subtask {
    id: string;
    title: string;
    done: boolean;
}

export type RecurrenceFrequency = "weekly" | "biweekly" | "custom";

export interface RecurrenceRule {
    frequency: RecurrenceFrequency;
    intervalDays?: number;
}

export interface Task {
    id: string;
    courseId: string; //a task belongs to a course
    evaluationId?: string; //maybe associated to an evaluation but theres cases where it isnt associated
    title: string;
    dueDate: string;
    estimatedMinutes: number;
    actualMinutes: number;
    completed: boolean;
    createdAt: number; //for ordering and filtering
    subtasks?: Subtask[];
    blockedByTaskIds?: string[];
    recurrence?: RecurrenceRule;
    parentSeriesId?: string;
}
}

export interface FocusSession {
    id: string;
    taskId: string; //associated with a task
    courseId: string; //it duplicates a bit (the task is associated to a courseID) but it is more direct I think
    goalNote: string;
    plannedMinutes: number;
    actualMinutes: number;
    startedAt: number;
    endedAt: number;
    interruptions: number;
}

export interface AppState {
    courses: Course[];
    evaluations: Evaluation[];
    tasks: Task[];
    sessions: FocusSession[];
    scenarios: GradeScenario[];
}

export type FeasibilityStatus =
    | "guaranteed"
    | "achievable"
    | "stretch"
    | "impossible";

export interface GradeScenario {
    id: string;
    courseId: string;
    name: string;
    hypotheticalScores: Record<string, number>;
    createdAt: number;
}

export interface SimulationResult {
    projectedGrade: number | null;
    currentGradedWeight: number;
    simulatedWeight: number;
    remainingWeight: number;
    requiredRemainingScore: number | null;
    minPossibleGrade: number;
    maxPossibleGrade: number;
    feasibility: FeasibilityStatus;
    targetGrade: number;
}
