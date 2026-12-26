// builds the html shells for the stained glass backgrounds (styled in stainedGlass.css)

function buildSideGems(): string {
    return `
        <div class="sg-side-gems">
            <div class="sg-gem-row"><span class="sg-gem"></span></div>
            <div class="sg-gem-row"><span class="sg-gem"></span></div>
            <div class="sg-gem-row"><span class="sg-gem"></span></div>
        </div>
    `;
}

export function createSidebarArchSvg(): string {
    return `
        <div class="sg-sidebar" aria-hidden="true">
            <div class="sg-header">
                <div class="sg-arch">
                    <div class="sg-rays"></div>
                    <span class="sg-top-gem"></span>
                </div>
                <span class="sg-rosette sg-rosette--left"></span>
                <span class="sg-rosette sg-rosette--right"></span>
            </div>

            <div class="sg-body">
                <div class="sg-col sg-col--side sg-col--left">
                    <div class="sg-lancet"></div>
                    <span class="sg-drop"></span>
                    ${buildSideGems()}
                </div>
                <div class="sg-col"><div class="sg-lancet"></div></div>
                <div class="sg-col"><div class="sg-lancet"></div></div>
                <div class="sg-col"><div class="sg-lancet"></div></div>
                <div class="sg-col"><div class="sg-lancet"></div></div>
                <div class="sg-col sg-col--side sg-col--right">
                    <div class="sg-lancet"></div>
                    <span class="sg-drop"></span>
                    ${buildSideGems()}
                </div>
            </div>
        </div>
    `;
}

export function createSidebarSillSvg(): string {
    return `
        <div class="sg-sill-wrap" aria-hidden="true">
            <div class="sg-sill">
                <div class="sg-sill-cell sg-sill-cell--corner">
                    <div class="sg-sill-arch"></div>
                </div>
                <div class="sg-sill-cell sg-sill-cell--mint"></div>
                <div class="sg-sill-cell sg-sill-cell--center">
                    <span class="sg-sill-star"></span>
                    <div class="sg-medallion">
                        <span class="sg-medallion-dot"></span>
                    </div>
                    <span class="sg-sill-star"></span>
                </div>
                <div class="sg-sill-cell sg-sill-cell--blush"></div>
                <div class="sg-sill-cell sg-sill-cell--corner">
                    <div class="sg-sill-arch"></div>
                </div>
            </div>
        </div>
    `;
}

export function createMainVaultSvg(): string {
    return `
        <div class="sg-vault" aria-hidden="true">
            <div class="sg-vault-rib sg-vault-rib--left"></div>
            <div class="sg-vault-rib sg-vault-rib--right"></div>
            <div class="sg-vault-midline"></div>
        </div>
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
