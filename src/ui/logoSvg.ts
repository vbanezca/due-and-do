export function createLogoSvg(extraClass = ""): string {
    const className = extraClass ? `brand-logo ${extraClass}` : "brand-logo";
    return `
        <svg
            class="${className}"
            viewBox="0 0 270 86"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="due &amp; do"
        >
            <text
                class="brand-logo__text"
                x="135"
                y="58"
                text-anchor="middle"
                fill="url(#logo-indigo-gradient)"
            >
                due <tspan class="brand-logo__amp" dy="2">&amp;</tspan><tspan dy="-2"> do</tspan>
            </text>
        </svg>
        `;
}
