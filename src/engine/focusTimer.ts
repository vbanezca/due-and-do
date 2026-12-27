// drift-free countdown timer using timestamps instead of counting ticks

export interface TimerSnapshot {
    durationMs: number;
    remainingMs: number;
    running: boolean;
    finished: boolean;
}

export class FocusTimer {
    private durationMs: number;
    private remainingMs: number;
    private endTime: number | null = null;
    private running = false;

    constructor(durationMinutes = 25) {
        this.durationMs = durationMinutes * 60 * 1000;
        this.remainingMs = this.durationMs;
    }

    start(now = Date.now()): void {
        if (this.running || this.remainingMs <= 0) return;
        this.running = true;
        this.endTime = now + this.remainingMs;
    }

    pause(now = Date.now()): void {
        if (!this.running) return;
        this.remainingMs = this.getRemainingMs(now);
        this.running = false;
        this.endTime = null;
    }

    reset(durationMinutes?: number): void {
        if (durationMinutes !== undefined) {
            this.durationMs = durationMinutes * 60 * 1000;
        }
        this.remainingMs = this.durationMs;
        this.running = false;
        this.endTime = null;
    }

    getRemainingMs(now = Date.now()): number {
        if (!this.running || this.endTime === null) {
            return this.remainingMs;
        }
        return Math.max(0, this.endTime - now);
    }

    getSnapshot(now = Date.now()): TimerSnapshot {
        const remaining = this.getRemainingMs(now);
        const finished = remaining === 0;

        if (finished && this.running) {
            this.remainingMs = 0;
            this.running = false;
            this.endTime = null;
        }

        return {
            durationMs: this.durationMs,
            remainingMs: remaining,
            running: this.running,
            finished,
        };
    }
}

// format milliseconds as mm:ss
export function formatTime(ms: number): string {
    const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
