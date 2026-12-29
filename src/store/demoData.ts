import type { AppState, Course, Evaluation, Task } from "../types/models";

function offsetDate(daysFromToday: number): string {
    const date = new Date();
    date.setDate(date.getDate() + daysFromToday);
    return date.toISOString().split("T")[0];
}

export function createDemoState(): AppState {
    const calc: Course = {
        id: "course-calc",
        code: "MATH-001",
        name: "Calculus I",
        color: "cerulean",
        targetGrade: 85,
        createdAt: Date.now(),
    };
    const introProgramming: Course = {
        id: "course-intro",
        code: "INFO-001",
        name: "Introduction to Programming",
        color: "sage",
        targetGrade: 75,
        createdAt: Date.now(),
    };
    const dataStructures: Course = {
        id: "course-ds",
        code: "INFO-002",
        name: "Data Structures",
        color: "amethyst",
        targetGrade: 80,
        createdAt: Date.now(),
    };
    const eval1: Evaluation = {
        id: "eval1",
        courseId: calc.id,
        title: "Exam 1",
        weight: 40,
        dueDate: offsetDate(-5),
        score: 98,
        status: "graded",
    };

    const eval2: Evaluation = {
        id: "eval2",
        courseId: calc.id,
        title: "Exam 2",
        weight: 40,
        dueDate: offsetDate(15),
        status: "upcoming",
    };

    const eval3: Evaluation = {
        id: "eval3",
        courseId: introProgramming.id,
        title: "ProblemSet",
        weight: 30,
        dueDate: offsetDate(5),
        status: "in_progress",
    };

    const eval4: Evaluation = {
        id: "eval4",
        courseId: introProgramming.id,
        title: "Quiz 1",
        weight: 10,
        dueDate: offsetDate(-5),
        score: 90,
        status: "graded",
    };

    const eval5: Evaluation = {
        id: "eval5",
        courseId: dataStructures.id,
        title: "Project",
        weight: 40,
        dueDate: offsetDate(20),
        status: "in_progress",
    };

    const eval6: Evaluation = {
        id: "eval6",
        courseId: dataStructures.id,
        title: "Exam",
        weight: 40,
        dueDate: offsetDate(5),
        status: "upcoming",
    };

    const task1: Task = {
        id: "task1",
        courseId: calc.id,
        title: "Copy Unit 3 lecture",
        dueDate: offsetDate(2),
        estimatedMinutes: 30,
        actualMinutes: 0,
        completed: false,
        createdAt: new Date(offsetDate(-5)).getTime(),
    };

    const task2: Task = {
        id: "task2",
        courseId: calc.id,
        evaluationId: eval2.id,
        title: "Prepare Flashcards for Unit 2",
        dueDate: offsetDate(7),
        estimatedMinutes: 60,
        actualMinutes: 0,
        completed: false,
        createdAt: new Date(offsetDate(-2)).getTime(),
    };

    const task3: Task = {
        id: "task3",
        courseId: introProgramming.id,
        title: "Complete Problem 3",
        dueDate: offsetDate(2),
        estimatedMinutes: 30,
        actualMinutes: 0,
        completed: false,
        createdAt: Date.now(),
    };

    const task4: Task = {
        id: "task4",
        courseId: dataStructures.id,
        evaluationId: eval6.id,
        title: "Prepare tree structures flashcards",
        dueDate: offsetDate(-2),
        estimatedMinutes: 30,
        actualMinutes: 30,
        completed: true,
        createdAt: new Date(offsetDate(-5)).getTime(),
    };

    const task5: Task = {
        id: "task5",
        courseId: dataStructures.id,
        evaluationId: eval6.id,
        title: "Solve old exams",
        dueDate: offsetDate(2),
        estimatedMinutes: 120,
        actualMinutes: 30,
        completed: false,
        createdAt: Date.now(),
    };

    return {
        courses: [calc, introProgramming, dataStructures],
        evaluations: [eval1, eval2, eval3, eval4, eval5, eval6],
        tasks: [task1, task2, task3, task4, task5],
        sessions: [
            {
                id: "demo-session-1",
                courseId: dataStructures.id,
                taskId: task4.id,
                goalNote: "Prepare tree structures flashcards",
                plannedMinutes: 30,
                actualMinutes: 30,
                startedAt: Date.now() - 1000 * 60 * 90,
                endedAt: Date.now() - 1000 * 60 * 60,
                interruptions: 1,
            },
            {
                id: "demo-session-2",
                courseId: dataStructures.id,
                taskId: task5.id,
                goalNote: "Solve first two past exam problems",
                plannedMinutes: 30,
                actualMinutes: 30,
                startedAt: Date.now() - 1000 * 60 * 45,
                endedAt: Date.now() - 1000 * 60 * 15,
                interruptions: 0,
            },
        ],
        scenarios: [],
    };
}
