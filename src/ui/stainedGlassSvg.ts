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
