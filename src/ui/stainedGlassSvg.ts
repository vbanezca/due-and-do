function leadStroke(d: string, width = 5): string {
    const innerWidth = Math.max(1.5, width - 3);
    return `
    <path d="${d}" fill="none" stroke="#3d2a23" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />
    <path d="${d}" fill="none" stroke="#c89f74" stroke-width="${innerWidth}" stroke-linecap="round" stroke-linejoin="round" />
`;
}

function createRosette(
    cx: number,
    cy: number,
    outerR: number,
    petals = 8,
): string {
    const petalColors = ["#fde0ea", "#ebd7fb", "#d7f2fc", "#fde8d3"];
    const step = 360 / petals;

    const petalsMarkup = Array.from({ length: petals }, (_, i) => {
        const angle = i * step;
        const fill = petalColors[i % petalColors.length];
        return `<ellipse cx="${cx}" cy="${cy - outerR * 0.56}" rx="${outerR * 0.28}" ry="${outerR * 0.44}" fill="${fill}" stroke="#3d2a23" stroke-width="1.3" transform="rotate(${angle} ${cx} ${cy})" />`;
    }).join("");

    return `
    <g>
    <circle cx="${cx}" cy="${cy}" r="${outerR + 2.5}" fill="#c89f74" stroke="#3d2a23" stroke-width="2" />
    <circle cx="${cx}" cy="${cy}" r="${outerR}" fill="#f3e6d3" stroke="#5d4032" stroke-width="1.2" />
    ${petalsMarkup}
    <circle cx="${cx}" cy="${cy}" r="${outerR * 0.26}" fill="#edb464" stroke="#3d2a23" stroke-width="1.4" />
    </g>
`;
}

export function createSidebarArchSvg(): string {
    const archPath =
        "M 8 178 L 8 118 Q 8 34 138 12 Q 268 34 268 118 L 268 178 Z";
    const innerArch =
        "M 18 178 L 18 120 Q 18 44 138 24 Q 258 44 258 120 L 258 178";
    const diamondPath = "M 138 22 Q 150 40 138 56 Q 126 40 138 22 Z";

    // Rayos de cristal pastel que salen desde detrás del logo
    const raySpecs = [
        { d: "M 138 145 L 0 178 L 0 88 Z", fill: "#e3e8fc" },
        { d: "M 138 145 L 0 88 L 62 0 Z", fill: "#d7f2fc" },
        { d: "M 138 145 L 62 0 L 138 0 Z", fill: "#fde8d3" },
        { d: "M 138 145 L 138 0 L 214 0 Z", fill: "#fde0ea" },
        { d: "M 138 145 L 214 0 L 276 88 Z", fill: "#ebd7fb" },
        { d: "M 138 145 L 276 88 L 276 178 Z", fill: "#d7f2fc" },
    ];

    const rays = raySpecs
        .map(
            (r) =>
                `<path d="${r.d}" fill="${r.fill}" fill-opacity="0.88" stroke="#3d2a23" stroke-width="1.6" />`,
        )
        .join("");

    // Cenefa de 5 mini arcos debajo del logo (52px de ancho cada uno)
    const arcadeColors = [
        "#fde8d3",
        "#ebd7fb",
        "#f3e6d3",
        "#d7f2fc",
        "#fde0ea",
    ];
    const miniArches = arcadeColors
        .map((color, i) => {
            const x = 8 + i * 52;
            const mid = x + 26;
            const d = `M ${x} 234 L ${x} 206 Q ${x} 184 ${mid} 182 Q ${x + 52} 184 ${x + 52} 206 L ${x + 52} 234`;
            return `
        <path d="${d} Z" fill="${color}" fill-opacity="0.72" />
        ${leadStroke(d, 4)}
    `;
        })
        .join("");

    return `
    <svg
    viewBox="0 0 276 238"
    preserveAspectRatio="xMidYMin meet"
    aria-hidden="true"
    >
    <defs>
        <clipPath id="sidebar-arch-clip">
        <path d="${archPath}" />
        </clipPath>
    </defs>

    <!-- Fondo sutil de las esquinas detrás de las rosetas -->
    <rect x="0" y="0" width="276" height="178" fill="#899bd4" fill-opacity="0.32" />

    <!-- Rayos recortados exactamente con la forma del arco -->
    <g clip-path="url(#sidebar-arch-clip)">
        ${rays}
        <ellipse cx="138" cy="112" rx="108" ry="62" fill="#fcf6eb" fill-opacity="0.7" />
        <path d="${diamondPath}" fill="#d7f2fc" stroke="#3d2a23" stroke-width="2" />
    </g>

    <!-- Nervaduras principales de bronce -->
    ${leadStroke(archPath, 6)}
    ${leadStroke(innerArch, 3.2)}
    ${leadStroke("M 8 178 L 268 178", 5.5)}

    <!-- Rosetas superiores simétricas -->
    ${createRosette(28, 28, 17, 8)}
    ${createRosette(248, 28, 17, 8)}

    <!-- Cenefa inferior -->
    ${miniArches}
    ${leadStroke("M 8 234 L 268 234", 5)}
    </svg>
`;
}

export function createSidebarSillSvg(): string {
    const leftArch = "M 8 72 L 8 52 Q 8 28 40 28 Q 72 28 72 52 L 72 72";
    const rightArch =
        "M 204 72 L 204 52 Q 204 28 236 28 Q 268 28 268 52 L 268 72";
    const leftDiamond = "M 84 50 L 98 36 L 112 50 L 98 64 Z";
    const rightDiamond = "M 164 50 L 178 36 L 192 50 L 178 64 Z";

    return `
        <svg
        viewBox="0 0 276 76"
        preserveAspectRatio="xMidYMax meet"
        aria-hidden="true"
        >
        <!-- Fondo suave de la banda inferior -->
        <rect x="8" y="28" width="260" height="44" fill="#d9a4bd" fill-opacity="0.34" />

        <!-- Mini arcos laterales en las esquinas -->
        <path d="${leftArch} Z" fill="#e8c29e" fill-opacity="0.7" />
        <path d="${rightArch} Z" fill="#e8c29e" fill-opacity="0.7" />

        <!-- Rombos celestes simétricos -->
        <path d="${leftDiamond}" fill="#d7f2fc" fill-opacity="0.88" stroke="#3d2a23" stroke-width="1.6" />
        <path d="${rightDiamond}" fill="#d7f2fc" fill-opacity="0.88" stroke="#3d2a23" stroke-width="1.6" />

        <!-- Nervaduras de bronce -->
        ${leadStroke("M 8 28 L 268 28", 4.5)}
        ${leadStroke("M 8 72 L 268 72", 5)}
        ${leadStroke("M 72 28 L 72 72", 4)}
        ${leadStroke("M 204 28 L 204 72", 4)}
        ${leadStroke(leftArch, 3.8)}
        ${leadStroke("M 40 28 L 40 72", 2.5)}
        ${leadStroke(rightArch, 3.8)}
        ${leadStroke("M 236 28 L 236 72", 2.5)}

        <!-- Roseta central reutilizando tu función -->
        ${createRosette(138, 50, 15, 6)}
        </svg>
    `;
}

export function createMainVaultSvg(): string {
    const panes = [
        // Bóvedas superiores (esquinas izquierda y derecha)
        {
            d: "M 0 0 L 290 0 Q 120 120 0 310 Z",
            fill: "#899bd4",
            opacity: 0.55,
        },
        {
            d: "M 290 0 L 530 0 Q 380 180 240 390 L 0 390 L 0 310 Q 120 120 290 0 Z",
            fill: "#7c63a6",
            opacity: 0.36,
        },
        {
            d: "M 1060 0 L 770 0 Q 940 120 1060 310 Z",
            fill: "#899bd4",
            opacity: 0.55,
        },
        {
            d: "M 770 0 L 530 0 Q 680 180 820 390 L 1060 390 L 1060 310 Q 940 120 770 0 Z",
            fill: "#d9a4bd",
            opacity: 0.38,
        },
        // Cristal central luminoso
        {
            d: "M 530 0 L 665 130 L 530 250 L 395 130 Z",
            fill: "#d7f2fc",
            opacity: 0.4,
        },
        // Paneles inferiores laterales y centro cálido
        {
            d: "M 0 390 L 240 390 Q 140 555 0 720 Z",
            fill: "#7ab8c9",
            opacity: 0.4,
        },
        {
            d: "M 1060 390 L 820 390 Q 920 555 1060 720 Z",
            fill: "#7c63a6",
            opacity: 0.46,
        },
        {
            d: "M 240 390 L 820 390 Q 920 555 1060 720 L 0 720 Q 140 555 240 390 Z",
            fill: "#e8c29e",
            opacity: 0.32,
        },
    ];

    const panesMarkup = panes
        .map(
            (p) =>
                `<path d="${p.d}" fill="${p.fill}" fill-opacity="${p.opacity}" stroke="#3d2a23" stroke-width="1.5" />`,
        )
        .join("");

    const ribs = [
        "M 0 265 Q 145 75 435 0",
        "M 1060 265 Q 915 75 625 0",
        "M 0 395 Q 185 135 530 0",
        "M 1060 395 Q 875 135 530 0",
        "M 0 390 L 1060 390",
        "M 0 585 Q 145 480 260 390",
        "M 1060 585 Q 915 480 800 390",
    ];

    const ribsMarkup = ribs.map((d) => leadStroke(d, 5)).join("");

    return `
        <svg
        viewBox="0 0 1060 720"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        >
        ${panesMarkup}
        ${ribsMarkup}
        </svg>
    `;
}

export function createStatBridgeSvg(): string {
    return `
    <div class="stat-bridge" aria-hidden="true">
        <svg viewBox="0 0 36 48" preserveAspectRatio="none">
            <path
                d="M 0 6 Q 10 18 18 18 Q 26 18 36 6 L 36 42 Q 26 30 18 30 Q 10 30 0 42 Z"
                fill="url(#metal-bronze-gradient)"
                stroke="#3d2a23"
                stroke-width="2"
                stroke-linejoin="round"
            />
            <path
                d="M 3 22 L 33 22"
                stroke="#f0d8b2"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-opacity="0.85"
            />
            <path
                d="M 3 26 L 33 26"
                stroke="#5d4032"
                stroke-width="1.5"
                stroke-linecap="round"
            />
        </svg>
    </div>
    `;
}
