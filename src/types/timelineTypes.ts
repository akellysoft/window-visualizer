import type { DisplaySnapshot } from "./windowVisualizerTypes";

export type TimelineEventType =
  | "relayout"
  | "layer_change"
  | "insets_change"
  | "visibility_change"
  | "focus_change";

export interface TimelineEvent {
  id: string;
  timestamp: number;
  type: TimelineEventType;
  windowName?: string;
  layerName?: string;
  summary: string;
  details: Record<string, unknown>;
  snapshotId?: string;
}

export interface TimelineSession {
  id: string;
  startTime: number;
  endTime: number;
  events: TimelineEvent[];
  snapshots: DisplaySnapshot[];
  deviceInfo?: {
    model: string;
    resolution: string;
    androidVersion: string;
  };
}

export interface RecordingState {
  status: "idle" | "recording" | "paused" | "stopped";
  deviceSerial?: string;
  startTime?: number;
  eventCount: number;
  bufferSize: number;
}
