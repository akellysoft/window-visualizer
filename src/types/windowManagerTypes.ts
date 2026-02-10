import type { Rect } from "./insets";

/** Single window from "WINDOW MANAGER WINDOWS" section */
export interface WindowState {
  index: number;
  windowHash: string;
  name: string;
  displayId: number;
  ownerUid: number;
  packageName: string;
  windowType: string;
  windowTypeCode: number;
  format: string;
  requestedSize: { width: number; height: number };
  frames: WindowFrames;
  visibility: "visible" | "gone" | "invisible";
  hasSurface: boolean;
  isOnScreen: boolean;
  isVisible: boolean;
  baseLayer: number;
  subLayer: number;
  providedInsets?: ProvidedInset[];
  animator: WindowAnimatorState;
}

export interface WindowFrames {
  parent: Rect;
  display: Rect;
  frame: Rect;
  last: Rect;
  insetsChanged: boolean;
}

export interface ProvidedInset {
  id: string;
  index: number;
  type: string;
  source: string;
  insetsSize?: { left: number; top: number; right: number; bottom: number };
}

export interface WindowAnimatorState {
  name: string;
  surfaceName?: string;
  shown: boolean;
  drawState: string;
}

/** Relayout event from logcat */
export interface RelayoutEvent {
  timestamp: number;
  windowHash: string;
  windowName: string;
  viewVisibility: number;
  requestedSize: { width: number; height: number };
  windowType: string;
  displayId: number;
  oldFrame?: Rect;
  newFrame?: Rect;
}
