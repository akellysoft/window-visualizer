export type { Rect, Point } from "./insets";
import type { InsetsState } from "./insets";
import type { SurfaceFlingerLayer } from "./surfaceFlingerTypes";
import type { WindowState } from "./windowManagerTypes";

export type { DisplayCutout } from "./insets";

/** A single snapshot of the entire display state at a point in time */
export interface DisplaySnapshot {
  id: string;
  timestamp: number;
  source: "dumpstate" | "logcat" | "manual";
  display: DisplayInfo;
  layers: SurfaceFlingerLayer[];
  windows: WindowState[];
  insetsState?: InsetsState;
}

export interface DisplayInfo {
  displayId: number;
  resolution: { width: number; height: number };
  dpi: { x: number; y: number };
  rotation: number;
  activeMode?: DisplayMode;
  cutout?: import("./insets").DisplayCutout;
}

export interface DisplayMode {
  id: number;
  hwcId: number;
  resolution: string;
  vsyncRate: number;
  dpi: string;
}
