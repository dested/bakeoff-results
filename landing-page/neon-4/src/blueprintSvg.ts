// Precision architectural orthographic line drawings of Porchlight (Front Elevation + Side Cutaway).
// Strictly grounded in facts from the brief: zero invented dimensions, zero invented radio specs.

export function renderBlueprintSvg(
  container: HTMLElement,
  initialSwitches: boolean[]
): { update: (switches: boolean[]) => void } {
  container.innerHTML = `
    <div class="blueprint-frame">
      <svg
        class="blueprint-svg"
        viewBox="0 0 880 420"
        role="img"
        aria-labelledby="blueprint-title blueprint-desc"
        xmlns="http://www.w3.org/2000/svg"
      >
        <title id="blueprint-title">Porchlight technical elevation and interior cutaway</title>
        <desc id="blueprint-desc">
          Architectural line drawing showing the front elevation with six frosted glass domes and six push switches,
          and a side cutaway showing the four AA batteries and self-contained radio inside the housing.
        </desc>

        <defs>
          <radialGradient id="bp-glow" cx="50%" cy="52%" r="54%">
            <stop offset="0%" stop-color="#f7b955" stop-opacity="0.72" />
            <stop offset="55%" stop-color="#e39234" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#e39234" stop-opacity="0" />
          </radialGradient>
          <pattern id="bp-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#9a6b2f" stroke-opacity="0.24" stroke-width="1" />
          </pattern>
        </defs>

        <!-- Fine architectural drafting border & subtle crosshair ticks -->
        <rect x="12" y="12" width="856" height="396" fill="none" stroke="#1e1b17" stroke-opacity="0.14" stroke-width="1" />
        <line x1="560" y1="36" x2="560" y2="384" stroke="#1e1b17" stroke-opacity="0.12" stroke-width="1" stroke-dasharray="3 5" />

        <!-- Section titles -->
        <text x="44" y="44" class="bp-section-label">FIG. 1 &mdash; FRONT ELEVATION</text>
        <text x="592" y="44" class="bp-section-label">FIG. 2 &mdash; SIDE SECTION</text>

        <!-- ================= FRONT ELEVATION ================= -->
        <g transform="translate(52, 118)">
          <!-- Tabletop datum line -->
          <line x1="-12" y1="196" x2="464" y2="196" stroke="#1e1b17" stroke-opacity="0.32" stroke-width="1" />

          <!-- Six frosted glass domes & stepped collars -->
          <g id="bp-front-domes">
            ${[0, 1, 2, 3, 4, 5]
              .map((i) => {
                const cx = 56 + i * 68;
                return `
                  <g class="bp-dome" data-bp-dome="${i}">
                    <circle class="bp-dome-halo" cx="${cx}" cy="46" r="34" fill="url(#bp-glow)" opacity="0" />
                    <!-- Glass dome outline -->
                    <path
                      class="bp-dome-glass"
                      d="M ${cx - 17} 82 L ${cx - 17} 48 A 17 17 0 0 1 ${cx + 17} 48 L ${cx + 17} 82"
                      fill="#f5efe2"
                      stroke="#1e1b17"
                      stroke-width="1.35"
                    />
                    <!-- Internal warm filament symbol -->
                    <line x1="${cx}" y1="80" x2="${cx}" y2="54" stroke="#9a6b2f" stroke-width="1" stroke-opacity="0.55" />
                    <circle cx="${cx}" cy="51" r="2.8" fill="none" stroke="#9a6b2f" stroke-width="1.1" stroke-opacity="0.65" />
                    <!-- Stepped brass collar -->
                    <path
                      d="M ${cx - 22} 96 L ${cx - 22} 89 L ${cx - 19} 82 L ${cx + 19} 82 L ${cx + 22} 89 L ${cx + 22} 96 Z"
                      fill="#ebe3d3"
                      stroke="#1e1b17"
                      stroke-width="1.3"
                    />
                  </g>
                `;
              })
              .join('')}
          </g>

          <!-- Main chamfered housing body -->
          <path
            d="M 14 96 L 438 96 L 446 104 L 446 180 L 438 188 L 14 188 L 6 180 L 6 104 Z"
            fill="#f4eee2"
            stroke="#1e1b17"
            stroke-width="1.5"
          />
          <!-- Front angled deck shadow crease -->
          <line x1="14" y1="108" x2="438" y2="108" stroke="#1e1b17" stroke-opacity="0.22" stroke-width="1" />
          <line x1="14" y1="176" x2="438" y2="176" stroke="#1e1b17" stroke-opacity="0.18" stroke-width="1" />

          <!-- Recessed shadow foot pad -->
          <rect x="26" y="188" width="400" height="8" rx="1.5" fill="#2c2620" fill-opacity="0.82" />

          <!-- Six front tactile push switches -->
          <g id="bp-front-switches">
            ${[0, 1, 2, 3, 4, 5]
              .map((i) => {
                const cx = 56 + i * 68;
                return `
                  <g class="bp-switch" data-bp-switch="${i}">
                    <circle cx="${cx}" cy="142" r="15.5" fill="#ebe3d3" stroke="#1e1b17" stroke-width="1.2" />
                    <circle class="bp-switch-cap" cx="${cx}" cy="142" r="10.5" fill="#f7f2e7" stroke="#1e1b17" stroke-width="1.25" />
                    <circle cx="${cx}" cy="166" r="1.8" fill="#1e1b17" fill-opacity="0.55" />
                  </g>
                `;
              })
              .join('')}
          </g>

          <!-- Callout 1: Warm glass domes -->
          <line x1="56" y1="24" x2="56" y2="-28" stroke="#9a6b2f" stroke-width="1" />
          <circle cx="56" cy="24" r="2.2" fill="#9a6b2f" />
          <text x="64" y="-32" class="bp-callout-title">WARM FROSTED GLASS</text>
          <text x="64" y="-18" class="bp-callout-sub">Visible from the top of the stairs</text>

          <!-- Callout 2: Six switches -->
          <line x1="192" y1="158" x2="192" y2="230" stroke="#9a6b2f" stroke-width="1" />
          <circle cx="192" cy="158" r="2.2" fill="#9a6b2f" />
          <text x="200" y="228" class="bp-callout-title">ONE SWITCH PER PERSON</text>
          <text x="200" y="242" class="bp-callout-sub">Up to six people &mdash; press on, press off</text>

          <!-- Callout 3: Brass or black housing -->
          <line x1="436" y1="96" x2="436" y2="-28" stroke="#9a6b2f" stroke-width="1" />
          <circle cx="436" cy="96" r="2.2" fill="#9a6b2f" />
          <text x="428" y="-32" text-anchor="end" class="bp-callout-title">BRASS OR BLACK</text>
          <text x="428" y="-18" text-anchor="end" class="bp-callout-sub">Eleven-person workshop, Duluth, MN</text>
        </g>

        <!-- ================= SIDE CUTAWAY SECTION ================= -->
        <g transform="translate(602, 118)">
          <!-- Tabletop datum line -->
          <line x1="-10" y1="196" x2="236" y2="196" stroke="#1e1b17" stroke-opacity="0.32" stroke-width="1" />

          <!-- Frosted glass dome profile -->
          <path
            d="M 88 82 L 88 48 A 17 17 0 0 1 122 48 L 122 82"
            fill="#f5efe2"
            stroke="#1e1b17"
            stroke-width="1.35"
          />
          <circle cx="105" cy="52" r="14" fill="url(#bp-glow)" opacity="0.7" />
          <path
            d="M 83 96 L 83 89 L 86 82 L 124 82 L 127 89 L 127 96 Z"
            fill="#ebe3d3"
            stroke="#1e1b17"
            stroke-width="1.3"
          />

          <!-- Cutaway solid metal wall (hatched outer shell) -->
          <path
            d="M 38 96 L 160 96 L 182 174 L 182 188 L 38 188 Z"
            fill="url(#bp-hatch)"
            stroke="#1e1b17"
            stroke-width="1.5"
          />
          <!-- Inner hollow chassis cavity -->
          <path
            d="M 48 106 L 151 106 L 169 170 L 169 178 L 48 178 Z"
            fill="#f6f1e6"
            stroke="#1e1b17"
            stroke-width="1.1"
          />

          <!-- Recessed shadow foot -->
          <rect x="48" y="188" width="124" height="8" rx="1.5" fill="#2c2620" fill-opacity="0.82" />

          <!-- Angled mechanical push switch on front slope -->
          <g transform="translate(172, 138) rotate(16)">
            <rect x="-12" y="-12" width="14" height="24" fill="#e5dccb" stroke="#1e1b17" stroke-width="1.1" />
            <rect x="2" y="-8.5" width="10" height="17" rx="1.5" fill="#d7b377" fill-opacity="0.55" stroke="#1e1b17" stroke-width="1.25" />
          </g>

          <!-- Four AA batteries compartment (clear schematic cells) -->
          <g transform="translate(56, 146)">
            <rect x="0" y="0" width="96" height="24" rx="2" fill="#efe7d6" stroke="#1e1b17" stroke-width="1.15" />
            <line x1="24" y1="0" x2="24" y2="24" stroke="#1e1b17" stroke-width="0.9" stroke-opacity="0.55" />
            <line x1="48" y1="0" x2="48" y2="24" stroke="#1e1b17" stroke-width="0.9" stroke-opacity="0.55" />
            <line x1="72" y1="0" x2="72" y2="24" stroke="#1e1b17" stroke-width="0.9" stroke-opacity="0.55" />
            <text x="12" y="15" text-anchor="middle" class="bp-cell-label">AA</text>
            <text x="36" y="15" text-anchor="middle" class="bp-cell-label">AA</text>
            <text x="60" y="15" text-anchor="middle" class="bp-cell-label">AA</text>
            <text x="84" y="15" text-anchor="middle" class="bp-cell-label">AA</text>
          </g>

          <!-- Self-contained radio module inside upper rear cavity -->
          <g transform="translate(56, 114)">
            <rect x="0" y="0" width="66" height="22" rx="1.5" fill="#e8dfd0" stroke="#9a6b2f" stroke-width="1.15" />
            <text x="33" y="14" text-anchor="middle" class="bp-cell-label">RADIO</text>
          </g>

          <!-- Callout 4: Own radio -->
          <line x1="56" y1="125" x2="18" y2="125" stroke="#9a6b2f" stroke-width="1" />
          <line x1="18" y1="125" x2="18" y2="-18" stroke="#9a6b2f" stroke-width="1" />
          <circle cx="56" cy="125" r="2.2" fill="#9a6b2f" />
          <text x="26" y="-22" class="bp-callout-title">ITS OWN RADIO</text>
          <text x="26" y="-8" class="bp-callout-sub">Up to three kilometres &middot; No internet</text>

          <!-- Callout 5: Four AA batteries -->
          <line x1="104" y1="170" x2="104" y2="230" stroke="#9a6b2f" stroke-width="1" />
          <circle cx="104" cy="170" r="2.2" fill="#9a6b2f" />
          <text x="112" y="228" class="bp-callout-title">FOUR AA BATTERIES</text>
          <text x="112" y="242" class="bp-callout-sub">Runs for a year</text>
        </g>
      </svg>
    </div>
  `;

  const update = (switches: boolean[]) => {
    for (let i = 0; i < 6; i++) {
      const on = Boolean(switches[i]);
      const dome = container.querySelector<SVGGElement>(`[data-bp-dome="${i}"]`);
      const sw = container.querySelector<SVGGElement>(`[data-bp-switch="${i}"]`);
      if (dome) {
        const halo = dome.querySelector<SVGCircleElement>('.bp-dome-halo');
        const glass = dome.querySelector<SVGPathElement>('.bp-dome-glass');
        if (halo) halo.setAttribute('opacity', on ? '1' : '0');
        if (glass) glass.setAttribute('fill', on ? '#f7d89c' : '#f5efe2');
      }
      if (sw) {
        const cap = sw.querySelector<SVGCircleElement>('.bp-switch-cap');
        if (cap) cap.setAttribute('fill', on ? '#d8a656' : '#f7f2e7');
      }
    }
  };

  update(initialSwitches);
  return { update };
}
