/**
 * Color system for SurfaceFlinger layer visualization.
 * Extends the existing insetColors pattern for HWC layer types.
 */

export type LayerColor = { stroke: string; fill: string };

/** Colors for well-known SurfaceFlinger window types (Window Type column in HWC dump). */
export const windowTypeColors: Record<number, LayerColor> = {
  1:    { stroke: "#3b82f6", fill: "rgba(59, 130, 246, 0.25)" },   // TYPE_BASE_APPLICATION
  2:    { stroke: "#8b5cf6", fill: "rgba(139, 92, 246, 0.25)" },   // TYPE_APPLICATION
  2000: { stroke: "#16a34a", fill: "rgba(22, 163, 74, 0.25)" },    // TYPE_STATUS_BAR
  2019: { stroke: "#2563eb", fill: "rgba(37, 99, 235, 0.25)" },    // TYPE_NAVIGATION_BAR
  2226: { stroke: "#f97316", fill: "rgba(249, 115, 22, 0.25)" },   // TYPE_NAVIGATION_BAR_PANEL / Edge panel
};

/** Colors assigned by layer name pattern (for layers without a typed window type). */
export const layerNameColors: Record<string, LayerColor> = {
  wallpaper:    { stroke: "#34d399", fill: "rgba(52, 211, 153, 0.22)" },
  statusbar:    { stroke: "#16a34a", fill: "rgba(22, 163, 74, 0.28)" },
  navigationbar:{ stroke: "#2563eb", fill: "rgba(37, 99, 235, 0.28)" },
  launcher:     { stroke: "#3b82f6", fill: "rgba(59, 130, 246, 0.25)" },
  dim:          { stroke: "#64748b", fill: "rgba(100, 116, 139, 0.18)" },
  gesture:      { stroke: "#f59e0b", fill: "rgba(245, 158, 11, 0.22)" },
  ime:          { stroke: "#ec4899", fill: "rgba(236, 72, 153, 0.22)" },
  split:        { stroke: "#a855f7", fill: "rgba(168, 85, 247, 0.22)" },
};

export const layerFallbackColor: LayerColor = { stroke: "#94a3b8", fill: "rgba(148, 163, 184, 0.18)" };

/**
 * Resolve a color for a SurfaceFlinger layer by window type then name.
 */
export function resolveLayerColor(windowType: number | undefined, name: string): LayerColor {
  if (windowType !== undefined && windowTypeColors[windowType]) {
    return windowTypeColors[windowType];
  }
  const lower = name.toLowerCase();
  for (const [pattern, color] of Object.entries(layerNameColors)) {
    if (lower.includes(pattern)) return color;
  }
  return layerFallbackColor;
}

/** Composition type labels from HWC dump. */
export const compositionTypeLabels: Record<string, string> = {
  DEVICE: "HW (Device)",
  CLIENT: "GPU (Client)",
  SOLID_COLOR: "Solid Color",
  CURSOR: "Cursor",
  SIDEBAND: "Sideband",
};

/** Layer type descriptions (Korean). */
export const layerTypeDescriptions: Record<string, string> = {
  wallpaper: "배경 화면 레이어",
  statusbar: "상단 상태바 레이어",
  navigationbar: "하단 내비게이션바 레이어",
  launcher: "런처 앱 레이어",
  dim: "딤(어두운) 레이어",
  gesture: "제스처 인식 레이어",
  ime: "소프트 키보드 레이어",
  split: "분할 화면 레이어",
};
