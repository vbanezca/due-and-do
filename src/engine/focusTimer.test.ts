import { describe, expect, it } from "vitest";
import { FocusTimer, formatTime } from "./focusTimer";

describe("FocusTimer", () => {
    it("counts down accurately based on timestamps", () => {
        const timer = new FocusTimer(25);
        timer.start(1000);

        // 10 seconds later
        expect(timer.getRemainingMs(11_000)).toBe(25 * 60 * 1000 - 10_000);
    });

    it("holds remaining time while paused and resumes cleanly", () => {
        const timer = new FocusTimer(10);
        timer.start(0);
        timer.pause(60_000); // 1 minute passed -> 9 minutes left

        // 5 minutes pass while paused, remaining should not change
        expect(timer.getRemainingMs(360_000)).toBe(9 * 60 * 1000);

        timer.start(360_000);
        expect(timer.getRemainingMs(420_000)).toBe(8 * 60 * 1000);
    });

    it("marks itself finished when time reaches zero", () => {
        const timer = new FocusTimer(1);
        timer.start(0);

        const snap = timer.getSnapshot(70_000);
        expect(snap.remainingMs).toBe(0);
        expect(snap.finished).toBe(true);
        expect(snap.running).toBe(false);
    });

    it("formats milliseconds into mm:ss", () => {
        expect(formatTime(25 * 60 * 1000)).toBe("25:00");
        expect(formatTime(65_000)).toBe("01:05");
        expect(formatTime(0)).toBe("00:00");
    });
});
