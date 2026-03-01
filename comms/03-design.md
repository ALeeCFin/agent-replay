# Design System -- Claude Replay Tool

## Aesthetic Direction

**Industrial Precision.** This tool is a conversation microscope for developers who dissect AI sessions the way an engineer reads oscilloscope traces. The design strips away every decorative impulse and replaces it with raw informational clarity: visible structure, monospace-forward typography, a muted dark canvas that lets semantic color do the talking. Think of a flight data recorder interface crossed with a high-end code editor -- every pixel earns its place by conveying information, not atmosphere. The palette is deliberately cold and neutral so that the semantic accent colors (user blue, assistant green, tool amber, error red) pop with authority.

## Color Palette

### CSS Variables -- Core

```css
--bg-primary:     #0c0e12;    /* deepest background -- main canvas */
--bg-secondary:   #12151a;    /* sidebar, panels */
--bg-surface:     #181b22;    /* cards, message containers */
--bg-elevated:    #1e222b;    /* popovers, dropdowns, modals */
--text-primary:   #d4d7de;    /* main body text -- warm gray, not pure white */
--text-secondary: #8b8f9a;    /* labels, metadata, timestamps */
--text-muted:     #505461;    /* disabled text, placeholders, dim annotations */
--accent-primary: #5b9bf7;    /* interactive elements, links, focus rings */
--accent-secondary:#3d6bb5;   /* hover states on accent-primary items */
--border-default: #282d38;    /* visible structure lines -- panels, cards */
--border-subtle:  #1c2029;    /* faint separators within sections */
```

### Semantic Colors

```css
--color-user:         #4a90d9;  /* user message accent -- steel blue */
--color-assistant:    #3fbc73;  /* assistant message accent -- malachite green */
--color-thinking:     #7c6fad;  /* thinking block accent -- muted lavender */
--color-tool:         #d49240;  /* tool use accent -- burnished amber */
--color-tool-result:  #6b7280;  /* tool result accent -- neutral gray */
--color-error:        #d94452;  /* error indicators -- signal red */
--color-success:      #3fbc73;  /* success/pass -- same as assistant green */
--color-warning:      #d4a240;  /* warning indicators -- goldenrod */

--color-bookmark-yellow: #d4a240;
--color-bookmark-red:    #d94452;
--color-bookmark-green:  #3fbc73;
--color-bookmark-blue:   #4a90d9;
```

### Extended Palette

```css
--color-code-bg:      #0f1116;  /* code block background -- darker than surface */
--color-selection:    #2a4a7a;  /* text selection highlight */
--color-search-match: #6b5b00;  /* search result background highlight */
--color-search-active:#8b7b00;  /* currently focused search match */
--color-focus-ring:   #5b9bf740; /* focus ring with transparency */
--color-diff-added-bg:    #1a2e1a; /* diff added line background */
--color-diff-removed-bg:  #2e1a1a; /* diff removed line background */
--color-diff-added-gutter:  #2a4a2a;
--color-diff-removed-gutter:#4a2a2a;
```

## Typography

### Font Stack

```css
--font-display:   'Space Grotesk', sans-serif;   /* Headings, stats, dashboard numbers */
--font-body:      'IBM Plex Sans', sans-serif;    /* Body text, UI labels, messages */
--font-mono:      'JetBrains Mono', monospace;    /* Code, terminal, thinking blocks, tool I/O */
```

**Rationale:** Space Grotesk has geometric precision and distinctive character shapes (the lowercase 'a' and 'g') that give headings an engineered feel without being cold. IBM Plex Sans is designed for information density at small sizes with excellent readability -- purpose-built for technical interfaces. JetBrains Mono is the gold standard for code: ligatures, clear distinction between similar glyphs (0/O, 1/l/I), and crisp rendering at all sizes.

**Google Fonts import:**
```
https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400&family=JetBrains+Mono:ital,wght@0,400;0,500;0,600;1,400&display=swap
```

### Scale

```css
--text-xs:   0.6875rem;  /* 11px -- fine metadata, line numbers */
--text-sm:   0.8125rem;  /* 13px -- labels, timestamps, secondary info */
--text-base: 0.875rem;   /* 14px -- body text, messages */
--text-lg:   1rem;       /* 16px -- section headings, prominent labels */
--text-xl:   1.25rem;    /* 20px -- page titles, session names */
--text-2xl:  1.5rem;     /* 24px -- dashboard hero numbers */
```

### Usage Rules

| Element | Font | Weight | Size | Line Height | Extra |
|---------|------|--------|------|-------------|-------|
| Sidebar project names | Space Grotesk | 600 | --text-sm | 1.3 | text-transform: uppercase; letter-spacing: 0.05em |
| Sidebar session labels | IBM Plex Sans | 400 | --text-sm | 1.4 | truncate with ellipsis |
| Message content (user/assistant text) | IBM Plex Sans | 400 | --text-base | 1.65 | |
| Code blocks | JetBrains Mono | 400 | --text-sm | 1.55 | font-feature-settings: "liga" 1 |
| Thinking blocks | JetBrains Mono | 400 | --text-sm | 1.5 | opacity: 0.7; font-style: italic |
| Tool use name/header | JetBrains Mono | 500 | --text-sm | 1.3 | |
| Timeline labels | Space Grotesk | 500 | --text-xs | 1.2 | |
| Dashboard stats/numbers | Space Grotesk | 600 | --text-2xl | 1.1 | font-variant-numeric: tabular-nums |
| Dashboard labels | IBM Plex Sans | 500 | --text-xs | 1.2 | text-transform: uppercase; letter-spacing: 0.08em |
| Time gap divider labels | IBM Plex Sans | 400 | --text-xs | 1.0 | color: var(--text-muted) |
| Keyboard shortcut keys | JetBrains Mono | 500 | --text-xs | 1.0 | inside kbd elements |
| Filter tag text | IBM Plex Sans | 500 | --text-xs | 1.0 | |

## Component Theming

### Message Bubbles

```css
/* User messages */
.message-user {
  background: var(--bg-surface);
  border: 1px solid var(--border-default);
  border-left: 3px solid var(--color-user);
  padding: 12px 16px;
  border-radius: 2px;
  margin: 2px 0;
}

/* Assistant messages */
.message-assistant {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--color-assistant);
  padding: 12px 16px;
  border-radius: 2px;
  margin: 2px 0;
}

/* Focused message (j/k navigation target) */
.message-focused {
  border-left-width: 3px;
  border-left-color: var(--accent-primary);
  background: #181d28; /* slightly blue-shifted surface */
  box-shadow: inset 0 0 0 1px var(--accent-primary)20;
}

/* Hover state */
.message:hover {
  background: #1a1e27; /* subtle lift */
}

/* Error-containing message */
.message-has-error {
  border-left-color: var(--color-error);
}
```

**Design note:** No rounded bubbles. Messages are flat, full-width blocks stacked vertically with minimal gap. The left border is the primary type indicator -- this creates a visible "rail" down the left side of the conversation that you can scan at a glance to see the conversation rhythm (blue-green-green-blue-green).

### Content Block Tags

Tags are small inline badges appearing before each content block.

```css
/* Base tag style */
.content-tag {
  font: 500 var(--text-xs) var(--font-body);
  padding: 1px 6px;
  border-radius: 2px;
  cursor: pointer;
  transition: opacity 120ms ease;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

/* Active (filter ON) -- filled */
.tag-thinking   { background: var(--color-thinking);      color: #fff; }
.tag-tool-use   { background: var(--color-tool);           color: #000; }
.tag-tool-result{ background: var(--color-tool-result);    color: #fff; }
.tag-text       { background: var(--color-assistant);      color: #000; }
.tag-user       { background: var(--color-user);           color: #fff; }
.tag-code       { background: #b8860b;                     color: #000; }
.tag-tokens     { background: var(--text-muted);           color: var(--bg-primary); }

/* Inactive (filter OFF) -- outlined, dimmed */
.tag-inactive {
  background: transparent;
  border: 1px solid currentColor;
  opacity: 0.35;
}
```

### Sidebar

```css
.sidebar {
  background: var(--bg-secondary);
  border-right: 1px solid var(--border-default);
  width: 280px;
  min-width: 200px;
  max-width: 400px;
  font-family: var(--font-body);
}

.sidebar-item {
  padding: 6px 12px;
  border-left: 2px solid transparent;
  transition: background 80ms ease, border-color 80ms ease;
}

.sidebar-item:hover {
  background: var(--bg-surface);
}

.sidebar-item-selected {
  background: var(--bg-surface);
  border-left-color: var(--accent-primary);
}

/* Project headers */
.sidebar-project {
  font: 600 var(--text-xs) var(--font-display);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-secondary);
  padding: 10px 12px 4px;
}

/* Session entries */
.sidebar-session {
  font: 400 var(--text-sm) var(--font-body);
  color: var(--text-primary);
}

.sidebar-session-meta {
  font: 400 var(--text-xs) var(--font-body);
  color: var(--text-muted);
}

/* Indentation: projects at 0px, sessions indented 8px */
/* Tree connector lines: 1px solid var(--border-subtle) */
```

### Code Blocks

```css
.code-block {
  background: var(--color-code-bg);
  border: 1px solid var(--border-default);
  border-radius: 2px;
  padding: 12px 14px;
  margin: 8px 0;
  overflow-x: auto;
  font: 400 var(--text-sm)/1.55 var(--font-mono);
}

/* Line numbers */
.code-line-number {
  color: var(--text-muted);
  font: 400 var(--text-xs) var(--font-mono);
  user-select: none;
  padding-right: 16px;
  text-align: right;
  min-width: 32px;
}

/* Copy button -- top-right corner */
.code-copy-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  padding: 4px 8px;
  font: 500 var(--text-xs) var(--font-mono);
  color: var(--text-muted);
  background: var(--bg-elevated);
  border: 1px solid var(--border-default);
  border-radius: 2px;
  opacity: 0;
  transition: opacity 120ms ease;
}
.code-block:hover .code-copy-btn {
  opacity: 1;
}
.code-copy-btn:hover {
  color: var(--text-primary);
  border-color: var(--accent-primary);
}
```

**Syntax theme:** Custom dark theme based on the palette. Token colors:

```css
--syntax-keyword:     #c678dd;   /* purple -- if/else/return/function */
--syntax-string:      #98c379;   /* green -- string literals */
--syntax-number:      #d19a66;   /* amber -- numeric literals */
--syntax-comment:     #505461;   /* muted -- comments */
--syntax-function:    #61afef;   /* blue -- function names */
--syntax-variable:    #e06c75;   /* red-pink -- variables */
--syntax-type:        #e5c07b;   /* gold -- types, classes */
--syntax-operator:    #8b8f9a;   /* secondary text -- operators */
--syntax-punctuation: #636a7a;   /* between muted and secondary */
--syntax-property:    #d4d7de;   /* primary text -- object properties */
--syntax-regex:       #56b6c2;   /* teal -- regex */
--syntax-tag:         #e06c75;   /* red-pink -- HTML/JSX tags */
--syntax-attr:        #d19a66;   /* amber -- attributes */
```

### Timeline Scrubber

```css
.timeline {
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-default);
  height: 36px;
  padding: 0 16px;
}

.timeline-track {
  background: var(--border-default);
  height: 4px;
  border-radius: 2px;
  position: relative;
}

.timeline-thumb {
  width: 12px;
  height: 12px;
  background: var(--accent-primary);
  border: 2px solid var(--bg-primary);
  border-radius: 50%;
  position: absolute;
  top: -4px;
  cursor: grab;
  transition: transform 80ms ease;
}
.timeline-thumb:hover {
  transform: scale(1.3);
}

/* Markers -- small vertical ticks above the track */
.timeline-marker {
  width: 2px;
  height: 8px;
  position: absolute;
  bottom: 100%;
  margin-bottom: 2px;
}
.marker-user       { background: var(--color-user); }
.marker-assistant   { background: var(--color-assistant); }
.marker-tool       { background: var(--color-tool); height: 5px; }
.marker-error      { background: var(--color-error); height: 10px; }

/* Bookmark markers -- diamond shape */
.marker-bookmark {
  width: 6px;
  height: 6px;
  transform: rotate(45deg);
  position: absolute;
  top: -10px;
  /* color set dynamically from bookmark color */
}
```

### Terminal Pane

```css
.terminal-pane {
  background: #0a0c0f;  /* even darker than primary bg -- distinct zone */
  font-family: var(--font-mono);
}

/* xterm.js theme overrides */
:root {
  --terminal-bg:         #0a0c0f;
  --terminal-foreground: #c8ccd4;
  --terminal-cursor:     #5b9bf7;  /* accent-primary block cursor */
  --terminal-selection:  #2a4a7a;
}

/* Highlight preview banner */
.highlight-preview {
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--color-tool);
  padding: 8px 12px;
  font: 400 var(--text-sm)/1.4 var(--font-mono);
  color: var(--text-secondary);
  max-height: 80px;
  overflow-y: auto;
}
.highlight-preview-label {
  font: 500 var(--text-xs) var(--font-display);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-tool);
  margin-bottom: 4px;
}
```

### Cost Dashboard

```css
.cost-dashboard {
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-default);
  padding: 10px 16px;
  display: flex;
  gap: 24px;
  align-items: baseline;
}

/* Stat items */
.stat-value {
  font: 600 var(--text-xl) var(--font-display);
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}
.stat-label {
  font: 500 var(--text-xs) var(--font-body);
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

/* Cache hit badge */
.cache-hit-high   { color: var(--color-success); }   /* >70% */
.cache-hit-medium { color: var(--color-warning); }    /* 30-70% */
.cache-hit-low    { color: var(--color-error); }      /* <30% */

/* Sparkline */
.sparkline-line  { stroke: var(--accent-primary); stroke-width: 1.5px; fill: none; }
.sparkline-fill  { fill: var(--accent-primary); opacity: 0.08; }
.sparkline-point { fill: var(--accent-primary); r: 2px; }
.sparkline-point-max { fill: var(--color-warning); r: 3px; } /* most expensive turn */
```

### Diff View

```css
.diff-view {
  font: 400 var(--text-sm)/1.5 var(--font-mono);
  border: 1px solid var(--border-default);
  border-radius: 2px;
  overflow: hidden;
}

.diff-added {
  background: var(--color-diff-added-bg);
}
.diff-removed {
  background: var(--color-diff-removed-bg);
}
.diff-gutter {
  background: var(--bg-secondary);
  color: var(--text-muted);
  font: 400 var(--text-xs) var(--font-mono);
  padding: 0 8px;
  user-select: none;
}
.diff-gutter-added  { background: var(--color-diff-added-gutter); }
.diff-gutter-removed{ background: var(--color-diff-removed-gutter); }
```

### Time Gap Dividers

```css
/* Base divider */
.time-gap {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 16px;
  color: var(--text-muted);
  font: 400 var(--text-xs) var(--font-body);
}
.time-gap-line {
  flex: 1;
  height: 1px;
}

/* Short: 30s-2min */
.time-gap-short .time-gap-line {
  background: var(--border-subtle);
}

/* Medium: 2min-10min */
.time-gap-medium .time-gap-line {
  background: var(--border-default);
}
.time-gap-medium {
  color: var(--text-secondary);
}

/* Long: 10min-1hr */
.time-gap-long .time-gap-line {
  background: var(--border-default);
  border-style: dashed; /* use repeating-linear-gradient for dashes */
  height: 0;
  border-top: 1px dashed var(--text-muted);
}
.time-gap-long {
  color: var(--text-secondary);
  font-weight: 500;
}

/* Very long: 1hr+ */
.time-gap-very-long .time-gap-line {
  border-top: 2px solid var(--text-muted);
  height: 0;
}
.time-gap-very-long {
  color: var(--text-primary);
  font: 500 var(--text-sm) var(--font-display);
  padding: 12px 16px;
}
```

### Bookmarks

```css
.bookmark-btn {
  opacity: 0;
  transition: opacity 120ms ease;
  color: var(--text-muted);
  padding: 2px;
}
.message:hover .bookmark-btn {
  opacity: 0.5;
}
.bookmark-btn:hover {
  opacity: 1;
  color: var(--color-bookmark-yellow);
}
.bookmark-btn-active {
  opacity: 1;
  /* color set by bookmark's chosen color */
}

/* Bookmark list in sidebar */
.bookmark-list-item {
  padding: 6px 12px;
  border-left: 3px solid; /* color from bookmark color */
  font: 400 var(--text-sm) var(--font-body);
  cursor: pointer;
}
.bookmark-list-item:hover {
  background: var(--bg-surface);
}
.bookmark-note {
  font: 400 var(--text-xs) var(--font-body);
  color: var(--text-secondary);
  font-style: italic;
}
```

### Search Bar

```css
.search-bar {
  background: var(--bg-elevated);
  border: 1px solid var(--border-default);
  border-radius: 2px;
  padding: 6px 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
}
.search-input {
  background: transparent;
  border: none;
  color: var(--text-primary);
  font: 400 var(--text-base) var(--font-body);
  outline: none;
  flex: 1;
}
.search-count {
  font: 500 var(--text-xs) var(--font-mono);
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}
.search-highlight {
  background: var(--color-search-match);
  color: var(--text-primary);
  border-radius: 1px;
}
.search-highlight-active {
  background: var(--color-search-active);
  outline: 1px solid var(--color-warning);
}
```

### Error Components

```css
.error-summary {
  background: #1a1215; /* very subtle red-shifted bg */
  border: 1px solid #3a1a1a;
  border-left: 3px solid var(--color-error);
  padding: 8px 12px;
  font: 400 var(--text-sm) var(--font-body);
}
.error-summary-count {
  font: 600 var(--text-base) var(--font-display);
  color: var(--color-error);
}
.error-list-item {
  padding: 4px 0;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
}
.error-list-item:hover {
  color: var(--color-error);
}
.error-type-badge {
  font: 500 var(--text-xs) var(--font-mono);
  padding: 1px 4px;
  background: #2a1515;
  border: 1px solid var(--color-error);
  border-radius: 2px;
  color: var(--color-error);
}
```

### Export Dialog

```css
.export-dialog {
  background: var(--bg-elevated);
  border: 1px solid var(--border-default);
  border-radius: 4px;
  padding: 20px 24px;
  min-width: 400px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.6);
}
.export-dialog h2 {
  font: 600 var(--text-lg) var(--font-display);
  color: var(--text-primary);
  margin-bottom: 16px;
}
```

### File Activity Sidebar

```css
.file-sidebar {
  background: var(--bg-secondary);
  border-left: 1px solid var(--border-default);
  width: 260px;
  font: 400 var(--text-sm) var(--font-body);
}
.file-item {
  padding: 4px 12px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
}
.file-item:hover {
  background: var(--bg-surface);
}
.file-path {
  font: 400 var(--text-xs) var(--font-mono);
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
}
.file-freq-badge {
  font: 500 var(--text-xs) var(--font-mono);
  color: var(--text-muted);
}
/* Mini heatmap bar */
.file-heatmap {
  height: 3px;
  border-radius: 1px;
  background: var(--border-subtle);
  overflow: hidden;
}
.file-heatmap-segment {
  height: 100%;
  /* color based on action type: read=blue, edit=amber, write=green */
}
```

### Keyboard Shortcuts Overlay

```css
.shortcuts-overlay {
  background: var(--bg-elevated);
  border: 1px solid var(--border-default);
  border-radius: 4px;
  padding: 24px 32px;
  max-width: 560px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.6);
}
kbd {
  font: 500 var(--text-xs) var(--font-mono);
  background: var(--bg-primary);
  border: 1px solid var(--border-default);
  border-bottom: 2px solid var(--border-default);
  border-radius: 3px;
  padding: 2px 6px;
  color: var(--text-primary);
}
```

### Session Compare

```css
.compare-stats-bar {
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--border-default);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  padding: 8px 16px;
  gap: 12px;
}
.compare-divider {
  width: 1px;
  background: var(--border-default);
}
.compare-sync-toggle {
  font: 500 var(--text-xs) var(--font-body);
  color: var(--text-secondary);
  padding: 4px 8px;
  border: 1px solid var(--border-default);
  border-radius: 2px;
  cursor: pointer;
}
.compare-sync-toggle-active {
  background: var(--accent-primary);
  color: #fff;
  border-color: var(--accent-primary);
}
```

## Animation & Motion

### Principles

Motion in this tool is **mechanical and immediate**, like the precise click of a well-engineered switch. No elastic bouncing, no playful overshoots, no decorative flourishes. Every animation communicates state change with minimum latency. The user should never feel like they are waiting for an animation to finish before they can act. When in doubt, cut the animation -- instant response is always preferable to a slow transition.

### Specific Animations

| Animation | Behavior |
|-----------|----------|
| Page/session load | Messages fade in as a batch (opacity 0 to 1, 150ms). No staggered reveals -- the data is the point, show it all. |
| Content block expand/collapse | Height transition, 150ms, ease-out. Content clips smoothly, no layout jump. |
| Filter toggle | Filtered-out blocks collapse to height 0 over 120ms. Filtered-in blocks expand from 0. Virtual list re-measures after transition. |
| Timeline marker hover | Tooltip fades in 80ms. Marker scales to 1.4x over 80ms. |
| Sidebar selection | Background color transitions 80ms. Left border appears instantly (no transition). |
| Message focus (j/k) | Scroll behavior: smooth (native CSS). Focus highlight fades in 80ms. |
| Search match highlight | Background color set instantly (no fade). Active match gets an additional 1px outline. |
| Bookmark creation | Pin icon fills with color instantly. A 1px ring expands outward and fades (200ms) as confirmation. |
| Error marker attention | No ongoing pulse. On first render, a single 400ms fade-in from double-size to normal. Static thereafter. |
| Pane resize | Allotment handles this -- real-time, no transition needed. Snappy. |

### Timing

```css
--duration-fast:    80ms;   /* hover states, toggles, small feedback */
--duration-medium: 150ms;   /* expand/collapse, transitions */
--duration-slow:   300ms;   /* page-level reveals, overlay appear */
```

### Easing

```css
--ease-default: cubic-bezier(0.2, 0, 0.38, 1);    /* slightly aggressive ease-out */
--ease-enter:   cubic-bezier(0, 0, 0.2, 1);        /* decelerate into place */
--ease-exit:    cubic-bezier(0.4, 0, 1, 1);        /* accelerate out */
```

## Spatial Composition

### Layout Philosophy

**Dense, structured, and visible.** The layout is an explicit grid -- panel borders are always visible, never implied by whitespace alone. Information density is maximized: messages stack tightly (2px gap), sidebars use compact padding, and vertical space is never wasted on decorative breathing room. The interface should feel like a panel of instruments: every region has a clear boundary and a clear purpose. Horizontal space is divided by explicit borders (the "industrial seam" motif). This is a tool that respects the user's screen real estate.

### Spacing Scale

Base unit: 4px. All spacing values are multiples of 4.

```css
--space-1:   4px;
--space-2:   8px;
--space-3:  12px;
--space-4:  16px;
--space-5:  20px;
--space-6:  24px;
--space-8:  32px;
--space-10: 40px;
--space-12: 48px;
```

### Key Dimensions

```css
--sidebar-width:        280px;
--sidebar-min-width:    200px;
--sidebar-max-width:    400px;
--message-max-width:    none;     /* full width -- no artificial max for information density */
--pane-gutter:          1px;      /* the Allotment sash is the only divider -- 1px border feel */
--content-padding:      16px;     /* internal padding for message content areas */
--card-border-radius:   2px;      /* sharp, almost square -- industrial */
--modal-border-radius:  4px;      /* slightly softer for overlays/dialogs */
--toolbar-height:       36px;     /* filter toolbar, stats bar compact height */
--timeline-height:      36px;
```

## Shadows & Depth

Shadows are minimal and only appear on truly elevated elements (overlays, dropdowns). The primary depth cue is **borders**, not shadows -- consistent with the industrial/utilitarian direction.

```css
--shadow-1: 0 1px 3px rgba(0, 0, 0, 0.3);                           /* subtle: tooltips */
--shadow-2: 0 4px 12px rgba(0, 0, 0, 0.4);                           /* card: search bar, popovers */
--shadow-3: 0 16px 48px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(0,0,0,0.2); /* overlay: modals, dialogs */
```

## Special Effects

### Custom Scrollbars

```css
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: var(--border-default);
  border-radius: 3px;
}
::-webkit-scrollbar-thumb:hover {
  background: var(--text-muted);
}
```

### Text Selection

```css
::selection {
  background: var(--color-selection);
  color: var(--text-primary);
}
```

### Focus Indicators

All interactive elements get a visible focus ring for keyboard navigation:

```css
:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 1px;
}
```

### Pane Sash (Resize Handle)

```css
.allotment-sash {
  background: var(--border-default) !important;
  width: 1px !important;  /* or height for horizontal splits */
}
.allotment-sash:hover {
  background: var(--accent-primary) !important;
  width: 3px !important;
  transition: background 80ms ease, width 80ms ease;
}
```

### Conversation Rail Effect

The left borders on messages create a continuous colored rail when scrolling. To enhance this, messages have 0 horizontal margin and the left border aligns perfectly across the full conversation height. This creates a visual "heartbeat" pattern -- blue tick, green tick, green tick, blue tick -- that gives the conversation a rhythm visible even during fast scrolling.

### No Decorative Effects

The design intentionally omits: gradients, grain overlays, glow effects, background textures, blur/frosted glass, and rounded avatar circles. Every visual element is structural and informational. The aesthetic is "precision instrument", not "polished product".

---

## Implementation Notes for Developers

1. **Tailwind config**: Map all CSS variables above into `tailwind.config.ts` under `extend.colors`, `extend.fontFamily`, `extend.spacing`, `extend.borderRadius`, and `extend.boxShadow`.

2. **Shadcn/ui theming**: Override the default shadcn CSS variables in `globals.css` to use this palette. Set `--radius: 2px` globally.

3. **Google Fonts**: Load Space Grotesk (400-700), IBM Plex Sans (400-600 + italic), and JetBrains Mono (400-600 + italic) in `index.html` or via `@import` in the root CSS.

4. **Prism/react-syntax-highlighter**: Use a custom theme object matching the `--syntax-*` variables above. Do not use a built-in theme.

5. **react-diff-viewer**: Override its theme prop to use `--color-diff-*` variables.

6. **xterm.js**: Pass the `--terminal-*` variables as the xterm theme configuration.

7. **Allotment**: Style the sash with the custom CSS above. Set `defaultSizes` based on pane configuration from the layout store.

8. **Dark mode only**: This tool does not need a light theme. The entire palette is designed for extended dark-mode use with colors chosen to minimize eye strain (no pure whites, no high-saturation large areas).
