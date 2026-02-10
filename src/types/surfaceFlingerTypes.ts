import type { Rect } from "./insets";

/** Layer from "Composition list" section - bottom-to-top ordered visible layers */
export interface SurfaceFlingerLayer {
  layerIndex: number;
  name: string;
  visibleReason: string;
  invisible?: boolean;
  invisibleReason?: string;
  bounds: Rect;
  transform?: string;
  input?: LayerInputInfo;
  metadata?: Record<string, string>;
  frameRate?: { hz: number; category: string; strategy: string };
}

/** Layer from "HWC layers" table - hardware compositor layer info */
export interface HwcLayer {
  name: string;
  zOrder: number;
  windowType: number;
  layerClass: number;
  compositionType: "DEVICE" | "CLIENT" | "SOLID_COLOR" | "CURSOR" | "SIDEBAND";
  transform: number;
  displayFrame: Rect;
  sourceCrop: Rect;
  focused: boolean;
  frameRateCompatibility: string;
}

/** Layer hierarchy tree node */
export interface LayerHierarchyNode {
  name: string;
  id: number;
  pid: string;
  uid: string;
  flags: string;
  children: LayerHierarchyNode[];
  depth: number;
}

/** Layer from "LayerFECompositionState list" - detailed composition state */
export interface LayerFEState {
  name: string;
  layerStack: number;
  isSecure: boolean;
  geomLayerTransform: string;
  transformMatrix?: number[][];
  geomBufferSize: Rect;
  geomContentCrop: Rect;
  geomCrop: { left: number; top: number; right: number; bottom: number };
  geomLayerBounds: { left: number; top: number; right: number; bottom: number };
  blend: "NONE" | "PREMULTIPLIED" | "COVERAGE";
  alpha: number;
  backgroundBlurRadius: number;
  compositionType: "DEVICE" | "CLIENT" | "SOLID_COLOR" | "CURSOR" | "SIDEBAND";
  hasBuffer: boolean;
  color: [number, number, number];
  isOpaque: boolean;
  dataspace: string;
}

export interface LayerInputInfo {
  flags: string;
  touchableRegion: Rect;
}
