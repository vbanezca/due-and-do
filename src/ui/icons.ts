function wrapIcon(paths: string, className = "ui-icon"): string {
    return `
        <svg
            class="${className}"
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            ${paths}
        </svg>
    `;
}

export const ICONS = {
    courses: wrapIcon(`
        <path d="M2 4h6A4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" />
        <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />    
    `),
    tasks: wrapIcon(`
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="m8 12.5 3 3 5.5-6" />  
    `),
    focus: wrapIcon(`
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2" />
        <path d="M9.5 2h5" />
        <path d="M12 2v3" />
        <path d="M17.7 7.4 19.2 5.8" />    
    `),
    checklist: wrapIcon(`
        <rect x="8" y="2" width="8" heigh="4" rx="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <path d="m9 14 2 2 4-4" />
    `),
} as const;
