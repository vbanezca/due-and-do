function leadStroke(d: string, width = 5): string {
    const innerWidth = Math.max(1.2, width * 0.58);
    const highlightWidth = Math.max(0.6, width * 0.24);

    return `
    <path d="${d}" fill="none" stroke="#3d2a23" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />
    <path d="${d}" fill="none" stroke="#91684b" stroke-width="${innerWidth}" stroke-linecap="round" stroke-linejoin="round" />
    <path d="${d}" fill="none" stroke="#f0d8b2" stroke-width="${highlightWidth}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.72" />
`;
}

type LeadSegment = { d: string; width: number };

function renderMergedLeads(segments: LeadSegment[]): string {
    const base = segments
        .map(
            ({ d, width }) =>
                `<path d="${d}" fill="none" stroke="#3d2a23" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />`,
        )
        .join("");

    const bronze = segments
        .map(({ d, width }) => {
            const innerWidth = Math.max(1.2, width * 0.58);
            return `<path d="${d}" fill="none" stroke="#91684b" stroke-width="${innerWidth}" stroke-linecap="round" stroke-linejoin="round" />`;
        })
        .join("");

    const highlight = segments
        .map(({ d, width }) => {
            const highlightWidth = Math.max(0.6, width * 0.24);
            return `<path d="${d}" fill="none" stroke="#f0d8b2" stroke-width="${highlightWidth}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.72" />`;
        })
        .join("");

    return `
        <g class="lead-layer-outline">${base}</g>
        <g class="lead-layer-bronze">${bronze}</g>
        <g class="lead-layer-highlight">${highlight}</g>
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
            const outerd = `M ${x} 234 L ${x} 206 Q ${x + 2} 184 ${mid} 178 Q ${x + 50} 184 ${x + 52} 206 L ${x + 52} 234`;
            const innerd = `M ${x + 7} 234 ; ${x + 7} 208 Q ${x + 9} 191 ${mid} 186 Q ${x + 43} 191 $ {x + 45} 208 L ${x + 45} 234`;
            return `
        <path d="${outerd} Z" fill="${color}" fill-opacity="0.72" />
        ${leadStroke(outerd, 4.5)}
        ${leadStroke(innerd, 2.2)}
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
    <rect x="8" y="178" wodth="260" height="56" fill="#9a82b5" fill-opacity="0.48" />
    ${miniArches}
    ${leadStroke("M 8 234 L 268 234", 5)}
    </svg>
`;
}

export function createSidebarSillSvg(): string {
    const sillLeads: LeadSegment[] = [
        // Main grid
        { d: "M 0 76 L 276 76", width: 7 },
        { d: "M 0 134 L 276 134", width: 7 },
        { d: "M 48 4 L 48 134", width: 6 },
        { d: "M 90 4 L 90 134", width: 6 },
        { d: "M 138 4 L 138 85", width: 5.5 },
        { d: "M 186 4 L 186 134", width: 6 },
        { d: "M 228 4 L 228 134", width: 6 },

        // Left & right double lancets
        { d: "M 27 76 L 27 134", width: 5 },
        { d: "M 6 134 Q 10 92 27 84 Q 44 92 48 134", width: 5.5 },
        { d: "M 13 134 Q 16 105 27 97 Q 38 105 41 134", width: 3 },
        { d: "M 249 76 L 249 134", width: 5 },
        { d: "M 228 134 Q 232 92 249 84 Q 266 92 270 134", width: 5.5 },
        { d: "M 235 134 Q 238 105 249 97 Q 260 105 263 134", width: 3 },

        // Star stems meeting the vertical columns & medallion
        { d: "M 114 105 L 118 105", width: 3.2 },
        { d: "M 158 105 L 162 105", width: 3.2 },
        { d: "M 90 105 L 94 105", width: 3 },
        { d: "M 182 105 L 186 105", width: 3 },
        { d: "M 90 88 Q 98 92 104 92", width: 2.8 },
        { d: "M 90 122 Q 98 118 104 118", width: 2.8 },
        { d: "M 186 88 Q 178 92 172 92", width: 2.8 },
        { d: "M 186 122 Q 178 118 172 118", width: 2.8 },
        // Star outlines merged with the stems
        {
            d: "M 94 105 Q 101 102 104 92 Q 107 102 114 105 Q 107 108 104 118 Q 101 108 94 105 Z",
            width: 2.8,
        },
        {
            d: "M 162 105 Q 169 102 172 92 Q 175 102 182 105 Q 175 108 172 118 Q 169 108 162 105 Z",
            width: 2.8,
        },

        // Medallion ring as a path so it merges with the stems too
        {
            d: "M 138 85 A 20 20 0 1 0 138 125 A 20 20 0 1 0 138 85 Z",
            width: 6.5,
        },
        // Flower petal outlines tangent to the inner dark border + smaller center dot
        {
            d: "M 133.8 95.5 A 4.2 6.5 0 1 0 142.2 95.5 A 4.2 6.5 0 1 0 133.8 95.5 Z",
            width: 2,
        },
        {
            d: "M 133.8 114.5 A 4.2 6.5 0 1 0 142.2 114.5 A 4.2 6.5 0 1 0 133.8 114.5 Z",
            width: 2,
        },
        {
            d: "M 122 105 A 6.5 4.2 0 1 0 135 105 A 6.5 4.2 0 1 0 122 105 Z",
            width: 2,
        },
        {
            d: "M 141 105 A 6.5 4.2 0 1 0 154 105 A 6.5 4.2 0 1 0 141 105 Z",
            width: 2,
        },
        { d: "M 135 105 A 3 3 0 1 0 141 105 A 3 3 0 1 0 135 105 Z", width: 2 },
    ];

    return `
    <svg
        viewBox="0 0 276 140"
        preserveAspectRatio="none"
        aria-hidden="true"
    >
        <defs>
            <linearGradient id="sill-aqua" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#c3e7f0" />
                <stop offset="55%" stop-color="#a8d5e5" />
                <stop offset="100%" stop-color="#d5c6e6" />
            </linearGradient>
            <linearGradient id="sill-blush" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#f5dde8" />
                <stop offset="50%" stop-color="#e7d6ec" />
                <stop offset="100%" stop-color="#d7e6f5" />
            </linearGradient>
            <linearGradient id="sill-mint" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#dfeee5" />
                <stop offset="100%" stop-color="#cde2d6" />
            </linearGradient>
            <linearGradient id="sill-pearl" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#d9dfea" />
                <stop offset="100%" stop-color="#ede6ef" />
            </linearGradient>
            <linearGradient id="sill-violet" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#c3b4de" />
                <stop offset="100%" stop-color="#9e9ad4" />
            </linearGradient>
        </defs>

        <!-- Capa de vidrio con textura noise -->
        <g filter="url(#stained-glass-noise)">
            <!-- Fila superior (5 paneles detrás del borde inferior de FOCUS) -->
            <rect x="6" y="4" width="42" height="72" fill="url(#sill-aqua)" />
            <rect x="48" y="4" width="42" height="72" fill="url(#sill-pearl)" />
            <rect x="90" y="4" width="48" height="72" fill="url(#sill-pearl)" />
            <rect x="138" y="4" width="48" height="72" fill="url(#sill-pearl)" />
            <rect x="186" y="4" width="42" height="72" fill="url(#sill-blush)" />
            <rect x="228" y="4" width="42" height="72" fill="url(#sill-violet)" />

            <!-- Fila inferior: base -->
            <rect x="6" y="76" width="42" height="58" fill="#d9dbe8" />
            <rect x="48" y="76" width="42" height="58" fill="url(#sill-mint)" />
            <rect x="90" y="76" width="96" height="58" fill="#f0ecf2" />
            <rect x="186" y="76" width="42" height="58" fill="url(#sill-blush)" />
            <rect x="228" y="76" width="42" height="58" fill="#d9dbe8" />

            <!-- Relleno interior de las lancetas dobles (izquierda) -->
            <path d="M 6 134 Q 14 96 27 84 Q 24 108 27 134 Z" fill="#cde5f0" />
            <path d="M 27 134 Q 30 108 27 84 Q 40 96 48 134 Z" fill="#e6dce9" />

            <!-- Relleno interior de las lancetas dobles (derecha) -->
            <path d="M 228 134 Q 236 96 249 84 Q 246 108 249 134 Z" fill="#e6dce9" />
            <path d="M 249 134 Q 252 108 249 84 Q 262 96 270 134 Z" fill="#cde5f0" />

            <!-- Estrellas cóncavas (diamantes curvados) celestes -->
            <path
                d="M 94 105 Q 101 102 104 92 Q 107 102 114 105 Q 107 108 104 118 Q 101 108 94 105 Z"
                fill="#96d2ec"
            />
            <path
                d="M 162 105 Q 169 102 172 92 Q 175 102 182 105 Q 175 108 172 118 Q 169 108 162 105 Z"
                fill="#96d2ec"
            />

            <!-- Medallón central: fondo azul cielo + flor de 4 pétalos rosa -->
            <circle cx="138" cy="105" r="20" fill="#9bd1ea" />
            <ellipse cx="138" cy="95.5" rx="4.2" ry="6.5" fill="#e6a6c3" />
            <ellipse cx="138" cy="114.5" rx="4.2" ry="6.5" fill="#e6a6c3" />
            <ellipse cx="127" cy="105" rx="6.5" ry="4.2" fill="#e6a6c3" />
            <ellipse cx="149" cy="105" rx="6.5" ry="4.2" fill="#e6a6c3" />
            <circle cx="138" cy="105" r="3" fill="#e8c28a" />
        </g>

        ${renderMergedLeads(sillLeads)}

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
