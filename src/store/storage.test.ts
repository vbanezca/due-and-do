import { beforeEach, describe, expect, it } from "vitest";
import { clearState, createEmptyState, loadState, saveState } from "./storage";

// tiny fake localStorage so vitest can run in node without extra setup
function createMockStorage() {
    const data = new Map<string, string>();
    return {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => {
            data.set(key, value);
        },
        removeItem: (key: string) => {
            data.delete(key);
        },
        clear: () => data.clear(),
    };
}

describe("storage", () => {
    beforeEach(() => {
        Object.defineProperty(globalThis, "localStorage", {
            value: createMockStorage(),
            configurable: true,
        });
    });

    it("returns an empty state when nothing is saved yet", () => {
        const state = loadState();
        expect(state).toEqual(createEmptyState());
    });

    it("saves and loads state back from localStorage", () => {
        const sample = createEmptyState();
        sample.courses.push({
            id: "c1",
            code: "MATH-201",
            name: "Calculus",
            color: "#3b82f6",
            targetGrade: 85,
            createdAt: 1000,
        });

        saveState(sample);
        const loaded = loadState();
        expect(loaded.courses).toHaveLength(1);
        expect(loaded.courses[0].code).toBe("MATH-201");
    });

    it("recovers safely if localStorage has broken json", () => {
        localStorage.setItem("due-and-do:v1", "{not valid json!!!");
        const loaded = loadState();
        expect(loaded).toEqual(createEmptyState());
    });

    it("clears saved state cleanly", () => {
        const sample = createEmptyState();
        saveState(sample);
        clearState();
        expect(localStorage.getItem("due-and-do:v1")).toBeNull();
    });
});
