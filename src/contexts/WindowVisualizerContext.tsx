import { createContext, useContext, useReducer, type ReactNode } from "react";
import type { DisplaySnapshot } from "@/types/windowVisualizerTypes";
import type { TimelineEvent, TimelineEventType, TimelineSession, RecordingState } from "@/types/timelineTypes";

type VisualizationTab = "layers" | "windows" | "insets" | "hierarchy" | "combined";

interface HoveredElement {
  type: "layer" | "window" | "inset";
  id: string;
}

interface WindowVisualizerState {
  currentSession: TimelineSession | null;
  currentSnapshotIndex: number;
  snapshots: DisplaySnapshot[];
  activeTab: VisualizationTab;
  selectedLayerName: string | null;
  selectedWindowHash: string | null;
  hoveredElement: HoveredElement | null;
  isPlaying: boolean;
  playbackSpeed: number;
  timelineFilter: TimelineEventType[];
  recording: RecordingState;
  showInvisibleLayers: boolean;
  showBounds: boolean;
  showLabels: boolean;
  opacity: number;
}

type WindowVisualizerAction =
  | { type: "SET_SESSION"; session: TimelineSession }
  | { type: "SET_SNAPSHOT_INDEX"; index: number }
  | { type: "ADD_SNAPSHOT"; snapshot: DisplaySnapshot }
  | { type: "SELECT_LAYER"; name: string | null }
  | { type: "SELECT_WINDOW"; hash: string | null }
  | { type: "SET_HOVERED"; element: HoveredElement | null }
  | { type: "SET_TAB"; tab: VisualizationTab }
  | { type: "TOGGLE_PLAYBACK" }
  | { type: "SET_PLAYBACK_SPEED"; speed: number }
  | { type: "SET_TIMELINE_FILTER"; filter: TimelineEventType[] }
  | { type: "ADD_EVENT"; event: TimelineEvent }
  | { type: "SET_RECORDING_STATE"; state: RecordingState }
  | { type: "TOGGLE_INVISIBLE_LAYERS" }
  | { type: "TOGGLE_BOUNDS" }
  | { type: "TOGGLE_LABELS" }
  | { type: "SET_OPACITY"; opacity: number }
  | { type: "RESET" };

const initialState: WindowVisualizerState = {
  currentSession: null,
  currentSnapshotIndex: 0,
  snapshots: [],
  activeTab: "layers",
  selectedLayerName: null,
  selectedWindowHash: null,
  hoveredElement: null,
  isPlaying: false,
  playbackSpeed: 1,
  timelineFilter: [],
  recording: { status: "idle", eventCount: 0, bufferSize: 0 },
  showInvisibleLayers: false,
  showBounds: true,
  showLabels: true,
  opacity: 1,
};

function reducer(state: WindowVisualizerState, action: WindowVisualizerAction): WindowVisualizerState {
  switch (action.type) {
    case "SET_SESSION":
      return {
        ...state,
        currentSession: action.session,
        snapshots: action.session.snapshots,
        currentSnapshotIndex: 0,
        selectedLayerName: null,
        selectedWindowHash: null,
      };
    case "SET_SNAPSHOT_INDEX":
      return { ...state, currentSnapshotIndex: action.index };
    case "ADD_SNAPSHOT":
      return { ...state, snapshots: [...state.snapshots, action.snapshot] };
    case "SELECT_LAYER":
      return { ...state, selectedLayerName: action.name };
    case "SELECT_WINDOW":
      return { ...state, selectedWindowHash: action.hash };
    case "SET_HOVERED":
      return { ...state, hoveredElement: action.element };
    case "SET_TAB":
      return { ...state, activeTab: action.tab };
    case "TOGGLE_PLAYBACK":
      return { ...state, isPlaying: !state.isPlaying };
    case "SET_PLAYBACK_SPEED":
      return { ...state, playbackSpeed: action.speed };
    case "SET_TIMELINE_FILTER":
      return { ...state, timelineFilter: action.filter };
    case "ADD_EVENT":
      if (!state.currentSession) return state;
      return {
        ...state,
        currentSession: {
          ...state.currentSession,
          events: [...state.currentSession.events, action.event],
        },
      };
    case "SET_RECORDING_STATE":
      return { ...state, recording: action.state };
    case "TOGGLE_INVISIBLE_LAYERS":
      return { ...state, showInvisibleLayers: !state.showInvisibleLayers };
    case "TOGGLE_BOUNDS":
      return { ...state, showBounds: !state.showBounds };
    case "TOGGLE_LABELS":
      return { ...state, showLabels: !state.showLabels };
    case "SET_OPACITY":
      return { ...state, opacity: action.opacity };
    case "RESET":
      return initialState;
    default:
      return state;
  }
}

interface WindowVisualizerContextValue {
  state: WindowVisualizerState;
  dispatch: React.Dispatch<WindowVisualizerAction>;
  currentSnapshot: DisplaySnapshot | null;
}

const WindowVisualizerContext = createContext<WindowVisualizerContextValue | null>(null);

export function WindowVisualizerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const currentSnapshot = state.snapshots[state.currentSnapshotIndex] ?? null;
  return (
    <WindowVisualizerContext.Provider value={{ state, dispatch, currentSnapshot }}>
      {children}
    </WindowVisualizerContext.Provider>
  );
}

export function useWindowVisualizer() {
  const context = useContext(WindowVisualizerContext);
  if (!context) {
    throw new Error("useWindowVisualizer must be used within a WindowVisualizerProvider");
  }
  return context;
}
