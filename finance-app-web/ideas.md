# Finance App Visual Direction

## Three stylistic approaches

### Theme Name: Ledger Garden
Very Brief Intro: A warm editorial finance workspace where money feels understandable, tactile, and calm. Deep pine, mineral blue, and a sharp chartreuse signal color make the dashboard feel like a considered personal journal rather than a banking portal.
Probability: 0.07

### Theme Name: Quiet Terminal
Very Brief Intro: A restrained dark utility interface with precise information density, monospaced accents, and a muted amber action color. It emphasizes confidence, speed, and operational clarity.
Probability: 0.04

### Theme Name: Coastal Balance
Very Brief Intro: A light, airy financial planner using sea-glass tones, generous whitespace, and soft illustrated forms. It makes routine tracking feel restorative and approachable.
Probability: 0.08

## Chosen Approach: Ledger Garden

### Design Movement
Contemporary editorial dashboard design, borrowing from independent magazine layouts, archival ledgers, and modern Swiss information design.

### Core Principles
1. Make financial information feel legible before it feels impressive: clear hierarchy, calm density, and visible context on every number.
2. Pair tactile warmth with precise data: paper-like surfaces and subtle grain support crisp charts, deltas, and labels.
3. Use asymmetry as navigation: a persistent left rail, offset hero copy, and varied panel widths prevent the dashboard from becoming a uniform card grid.
4. Use motion as confirmation, not decoration: small rises, fades, and press states should make the interface feel responsive without distracting from decisions.

### Color Philosophy
The canvas is a warm parchment white rather than a cold app gray, supporting the editorial ledger metaphor. Deep pine anchors text and navigation with the emotional intent of steadiness. Mineral blue is reserved for cash-flow and account signals, while a signature chartreuse called Signal Lime marks actions, healthy movement, and moments requiring attention. Terracotta and coral are used sparingly for spending outflows and due-soon states.

### Layout Paradigm
A persistent left navigation rail and an offset main content column. The dashboard opens with a wide, low-slung portfolio hero, followed by a split rhythm: a data-rich cash-flow panel beside an editorial-style insight column, then a wide list area for accounts, bills, and investments. On narrow screens the rail becomes a compact top bar and panels collapse into a readable single column.

### Signature Elements
1. A slim chartreuse “active edge” on selected navigation and critical insight cards.
2. Small monospaced eyebrow labels paired with large serif numeric headlines, like annotated ledger entries.
3. Quiet grain and paper-toned surfaces with one or two ink-blue chart strokes that feel plotted rather than glossy.

### Interaction Philosophy
Interactions should feel like turning a page or marking a ledger: direct, reversible, and clearly acknowledged. Filters update in place. Add flows use focused drawers/dialogs. Buttons have tactile press states, while hover reveals a slight lift and a clearer border rather than an exaggerated glow.

### Animation
Use 160–220ms ease-out transitions for buttons, tabs, navigation, and panels. Stagger dashboard section entrances by 45ms when the app first loads. Let the portfolio value count up subtly on first render, and let bars/charts reveal with a gentle vertical scale from 0.96 to 1. Respect `prefers-reduced-motion` and disable nonessential transforms there.

### Typography System
Use **DM Serif Display** for portfolio totals, section titles, and key editorial headlines. Use **Manrope** for body copy, controls, navigation, and table content. Use **IBM Plex Mono** for eyebrow labels, timestamps, ticker symbols, and compact numeric metadata. The hierarchy should contrast serif confidence with humanist utility rather than relying on weight alone.

### Brand Essence
Pocket finance command center for people who want a clearer relationship with everyday money and long-term investments, without the noise of a trading terminal. Personality adjectives: grounded, observant, quietly optimistic.

### Brand Voice
Headlines sound like calm observations, CTAs sound like practical invitations, and microcopy names the next decision without drama. Avoid generic filler and hype.

Example lines:
- “Your money, in better focus.”
- “Mark the bill. Keep the month moving.”

### Wordmark & Logo
A bold graphic mark built from two offset ledger strokes forming a small open leaf/arrow: one stroke represents today’s cash flow, the other represents long-term growth. The wordmark uses a custom high-contrast serif lockup for “morrow”, but the standalone mark is the primary icon and should remain recognizable at small sizes.

### Signature Brand Color
Signal Lime `#C7F36B` — an ownable, optimistic chartreuse that marks momentum and action against deep pine and parchment.

## Style Decisions
- Use the Ledger Garden direction across all UI files.
- Prefer asymmetrical layouts over centered dashboards.
- Keep surfaces warm and matte; reserve gradients for subtle background texture only.
- Use serif display typography with Manrope body copy and IBM Plex Mono metadata.
- Avoid generic rounded-card repetition; vary panel structure and radius intentionally.
