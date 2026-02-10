/**
 * Color system for Window Visualizer.
 * Provides consistent coloring for SurfaceFlinger layers, WindowManager windows, and insets.
 */

export type LayerColor = { stroke: string; fill: string };

// ── Insets (reused from tool-rack) ─────────────────────────────
export const insetTypeColors: Record<string, LayerColor> = {
  displayCutout:           { stroke: "#0ea5e9", fill: "rgba(14, 165, 233, 0.3)" },
  statusBars:              { stroke: "#16a34a", fill: "rgba(22, 163, 74, 0.28)" },
  navigationBars:          { stroke: "#2563eb", fill: "rgba(37, 99, 235, 0.28)" },
  systemGestures:          { stroke: "#f97316", fill: "rgba(249, 115, 22, 0.28)" },
  mandatorySystemGestures: { stroke: "#a855f7", fill: "rgba(168, 85, 247, 0.28)" },
  tappableElement:         { stroke: "#f59e0b", fill: "rgba(245, 158, 11, 0.28)" },
};

export const insetFallbackColor: LayerColor = { stroke: "#94a3b8", fill: "rgba(148, 163, 184, 0.22)" };

// ── SurfaceFlinger layers ──────────────────────────────────────
export const windowTypeColors: Record<number, LayerColor> = {
  1:    { stroke: "#3b82f6", fill: "rgba(59, 130, 246, 0.25)" },   // TYPE_BASE_APPLICATION
  2:    { stroke: "#8b5cf6", fill: "rgba(139, 92, 246, 0.25)" },   // TYPE_APPLICATION
  2000: { stroke: "#16a34a", fill: "rgba(22, 163, 74, 0.25)" },    // TYPE_STATUS_BAR
  2019: { stroke: "#2563eb", fill: "rgba(37, 99, 235, 0.25)" },    // TYPE_NAVIGATION_BAR
  2226: { stroke: "#f97316", fill: "rgba(249, 115, 22, 0.25)" },   // Edge panel
};

export const layerNamePatternColors: Record<string, LayerColor> = {
  wallpaper:     { stroke: "#34d399", fill: "rgba(52, 211, 153, 0.22)" },
  statusbar:     { stroke: "#16a34a", fill: "rgba(22, 163, 74, 0.28)" },
  navigationbar: { stroke: "#2563eb", fill: "rgba(37, 99, 235, 0.28)" },
  launcher:      { stroke: "#3b82f6", fill: "rgba(59, 130, 246, 0.25)" },
  dim:           { stroke: "#64748b", fill: "rgba(100, 116, 139, 0.18)" },
  gesture:       { stroke: "#f59e0b", fill: "rgba(245, 158, 11, 0.22)" },
  ime:           { stroke: "#ec4899", fill: "rgba(236, 72, 153, 0.22)" },
  split:         { stroke: "#a855f7", fill: "rgba(168, 85, 247, 0.22)" },
  inputmethod:   { stroke: "#ec4899", fill: "rgba(236, 72, 153, 0.22)" },
};

export const layerFallbackColor: LayerColor = { stroke: "#94a3b8", fill: "rgba(148, 163, 184, 0.18)" };

/** Resolve a color for a SurfaceFlinger/HWC layer. */
export function resolveLayerColor(windowType: number | undefined, name: string): LayerColor {
  if (windowType !== undefined && windowTypeColors[windowType]) {
    return windowTypeColors[windowType];
  }
  const lower = name.toLowerCase().replace(/[_\s]/g, "");
  for (const [pattern, color] of Object.entries(layerNamePatternColors)) {
    if (lower.includes(pattern)) return color;
  }
  return layerFallbackColor;
}

// ── WindowManager windows ──────────────────────────────────────
export const windowCategoryColors: Record<string, LayerColor> = {
  BASE_APPLICATION:  { stroke: "#3b82f6", fill: "rgba(59, 130, 246, 0.22)" },
  STATUS_BAR:        { stroke: "#16a34a", fill: "rgba(22, 163, 74, 0.22)" },
  NAVIGATION_BAR:    { stroke: "#2563eb", fill: "rgba(37, 99, 235, 0.22)" },
  INPUT_METHOD:      { stroke: "#ec4899", fill: "rgba(236, 72, 153, 0.22)" },
  WALLPAPER:         { stroke: "#34d399", fill: "rgba(52, 211, 153, 0.22)" },
};

export function resolveWindowColor(windowType: string): LayerColor {
  return windowCategoryColors[windowType] ?? layerFallbackColor;
}

// ── Composition type labels ────────────────────────────────────
export const compositionTypeLabels: Record<string, string> = {
  DEVICE: "HW (Device)",
  CLIENT: "GPU (Client)",
  SOLID_COLOR: "Solid Color",
  CURSOR: "Cursor",
  SIDEBAND: "Sideband",
};

// ── Timeline event category colors ─────────────────────────────
export const timelineEventColors: Record<string, string> = {
  relayout:          "#3b82f6",
  layer_change:      "#22d3ee",
  insets_change:     "#0ea5e9",
  visibility_change: "#f59e0b",
  focus_change:      "#a855f7",
};
