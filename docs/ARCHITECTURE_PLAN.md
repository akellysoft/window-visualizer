# Insets Visualizer v2 - Architecture Plan

## Overview

Extend the existing Insets Visualizer into a comprehensive Android windowing system log visualization tool. The new system parses SurfaceFlinger layer dumps, WindowManager window state, and insets logs from dumpstate files or real-time ADB logcat, providing a unified visual timeline of screen composition.

---

## 1. Data Model Design

### 1.1 Core Shared Types (`src/types/windowVisualizerTypes.ts`)

```typescript
// Re-export existing Rect, Point from insets.ts
export type { Rect, Point } from './insets';

/** Timestamp in milliseconds since epoch, or relative offset */
export type Timestamp = number;

/** A single snapshot of the entire display state at a point in time */
export interface DisplaySnapshot {
  id: string;                    // unique snapshot id
  timestamp: Timestamp;
  source: 'dumpstate' | 'logcat' | 'manual';
  display: DisplayInfo;
  layers: SurfaceFlingerLayer[];
  windows: WindowState[];
  insetsState?: InsetsState;     // reuse existing type
}

export interface DisplayInfo {
  displayId: number;
  resolution: { width: number; height: number };
  dpi: { x: number; y: number };
  rotation: number;              // 0, 90, 180, 270
  activeMode?: DisplayMode;
  cutout?: DisplayCutout;        // reuse existing type
}

export interface DisplayMode {
  id: number;
  hwcId: number;
  resolution: string;            // "1080x2340"
  vsyncRate: number;             // Hz
  dpi: string;                   // "386.37x385.95"
}
```

### 1.2 SurfaceFlinger Layer Types (`src/types/surfaceFlingerTypes.ts`)

Based on analysis of the dump file, three distinct layer formats exist:

```typescript
/** Layer from "Composition list" section - bottom-to-top ordered visible layers */
export interface SurfaceFlingerLayer {
  layerIndex: number;            // e.g. [79]
  name: string;                  // "StatusBar$_3874#97"
  visibleReason: string;         // "buffer=... frame=... color{...}"
  invisible?: boolean;
  invisibleReason?: string;      // "hidden by parent or layer flag"
  bounds: Rect;                  // {0,0,84,1080}
  transform?: string;            // "scale x=0.7500 y=0.7462"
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
  compositionType: 'DEVICE' | 'CLIENT' | 'SOLID_COLOR' | 'CURSOR' | 'SIDEBAND';
  transform: number;
  displayFrame: Rect;            // LTRB from "Disp Frame"
  sourceCrop: Rect;              // LTRB from "Source Crop" (float)
  focused: boolean;
  frameRateCompatibility: string;
}

/** Layer from "LayerFECompositionState list" - detailed composition state */
export interface LayerFEState {
  name: string;
  layerStack: number;
  isSecure: boolean;
  geomLayerTransform: string;    // "ROT_0", "IDENTITY", "SCALE", "TRANSLATE"
  transformMatrix?: number[][];  // 3x3 matrix
  geomBufferSize: Rect;
  geomContentCrop: Rect;
  geomCrop: { left: number; top: number; right: number; bottom: number };
  geomLayerBounds: { left: number; top: number; right: number; bottom: number };
  blend: 'NONE' | 'PREMULTIPLIED' | 'COVERAGE';
  alpha: number;
  backgroundBlurRadius: number;
  compositionType: 'DEVICE' | 'CLIENT' | 'SOLID_COLOR' | 'CURSOR' | 'SIDEBAND';
  hasBuffer: boolean;
  color: [number, number, number];
  isOpaque: boolean;
  dataspace: string;
}

/** Layer hierarchy tree node */
export interface LayerHierarchyNode {
  name: string;
  id: number;                    // e.g. #79
  pid: string;
  uid: string;
  flags: string;
  children: LayerHierarchyNode[];
  depth: number;
}

export interface LayerInputInfo {
  flags: string;
  touchableRegion: Rect;
}
```

### 1.3 WindowManager Types (`src/types/windowManagerTypes.ts`)

```typescript
/** Single window from "WINDOW MANAGER WINDOWS" section */
export interface WindowState {
  index: number;                 // Window #N
  windowHash: string;            // "cb053ce"
  name: string;                  // "com.sec.android.app.launcher/..."
  displayId: number;
  ownerUid: number;
  packageName: string;
  windowType: string;            // "BASE_APPLICATION", "STATUS_BAR", "NAVIGATION_BAR", etc.
  windowTypeCode: number;        // numeric type code (2000, 2019, etc.)
  format: string;                // "TRANSLUCENT", "TRANSPARENT"
  requestedSize: { width: number; height: number };
  gravity: string;               // "BOTTOM CENTER_VERTICAL"
  layoutInDisplayCutoutMode: string;
  frames: WindowFrames;
  visibility: 'visible' | 'gone' | 'invisible'; // derived from mViewVisibility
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
  type: string;                  // "navigationBars", "statusBars", etc.
  source: string;                // "FRAME", "DISPLAY"
  insetsSize?: { left: number; top: number; right: number; bottom: number };
}

export interface WindowAnimatorState {
  name: string;
  surfaceName?: string;
  shown: boolean;
  drawState: string;             // "HAS_DRAWN", "NO_SURFACE", etc.
}

/** Relayout event from logcat */
export interface RelayoutEvent {
  timestamp: Timestamp;
  windowHash: string;
  windowName: string;
  viewVisibility: number;
  requestedSize: { width: number; height: number };
  windowType: string;
  displayId: number;
  oldFrame?: Rect;
  newFrame?: Rect;
}
```

### 1.4 Timeline Types (`src/types/timelineTypes.ts`)

```typescript
export type TimelineEventType =
  | 'relayout'
  | 'layer_change'
  | 'insets_change'
  | 'visibility_change'
  | 'focus_change';

export interface TimelineEvent {
  id: string;
  timestamp: Timestamp;
  type: TimelineEventType;
  windowName?: string;
  layerName?: string;
  summary: string;               // Human-readable description
  details: Record<string, unknown>;
  snapshotId?: string;           // Reference to DisplaySnapshot
}

export interface TimelineSession {
  id: string;
  startTime: Timestamp;
  endTime: Timestamp;
  events: TimelineEvent[];
  snapshots: DisplaySnapshot[];
  deviceInfo?: {
    model: string;
    resolution: string;
    androidVersion: string;
  };
}

export interface RecordingState {
  status: 'idle' | 'recording' | 'paused' | 'stopped';
  deviceSerial?: string;
  startTime?: Timestamp;
  eventCount: number;
  bufferSize: number;
}
```

---

## 2. Parser Architecture

### 2.1 Parser Module Organization

```
src/components/windowVisualizer/parsers/
  index.ts                       # Re-exports all parsers
  dumpstateParser.ts             # Top-level dumpstate file sectioner
  surfaceFlingerParser.ts        # SurfaceFlinger section parsers
  windowManagerParser.ts         # WindowManager section parsers
  logcatEventParser.ts           # Logcat relayout/change event parser
  insetsParser.ts                # Re-export existing InsetsParser (unchanged)
  shared.ts                      # Shared regex utilities, rect parsing
```

### 2.2 Dumpstate Sectioner (`dumpstateParser.ts`)

Splits the massive dumpstate file into named sections for targeted parsing. Key sections to extract:

| Section marker | Parser target |
|---|---|
| `"Composition list"` through blank line | `surfaceFlingerParser.parseCompositionList()` |
| `"Display ... (active) HWC layers:"` through blank line | `surfaceFlingerParser.parseHwcLayers()` |
| `"LayerFECompositionState list"` through blank line | `surfaceFlingerParser.parseLayerFEStates()` |
| `"Layer Hierarchy"` through `"Offscreen Hierarchy"` | `surfaceFlingerParser.parseLayerHierarchy()` |
| `"SurfaceFlinger Effects"` through blank line | `surfaceFlingerParser.parseEffects()` |
| `"Pacesetter Display"` section | `surfaceFlingerParser.parseDisplayInfo()` |
| `"WINDOW MANAGER WINDOWS"` section | `windowManagerParser.parseWindows()` |
| `"WINDOW MANAGER DISPLAY CONTENTS"` section | `windowManagerParser.parseDisplayContents()` |
| `"WINDOW MANAGER ANIMATOR STATE"` section | `windowManagerParser.parseAnimatorState()` |
| Logcat lines matching `Relayout` pattern | `logcatEventParser.parseRelayoutEvents()` |

```typescript
export interface DumpstateSections {
  surfaceFlinger: {
    compositionList: string;
    hwcLayers: string;
    layerFEStates: string;
    layerHierarchy: string;
    effects: string;
    displayInfo: string;
  };
  windowManager: {
    windows: string;
    displayContents: string;
    animatorState: string;
    tokens: string;
  };
  logcat: string[];              // relevant logcat lines
}

export function extractSections(dumpstateText: string): DumpstateSections;
export function parseDumpstate(text: string): DisplaySnapshot;
```

### 2.3 SurfaceFlinger Parser (`surfaceFlingerParser.ts`)

Key regex patterns derived from actual dump analysis:

```typescript
// Composition list: "  Layer [79] Wallpaper BBQ wrapper 7_systemlock#79"
const COMPOSITION_LAYER_RE = /^\s*Layer\s+\[(\d+)\]\s+(.+)$/;
// visible reason: "    visible reason= buffer=... frame=... color{...}"
const VISIBLE_REASON_RE = /^\s+visible reason=(.*)$/;
// bounds: "    bounds={0,0,2340,1080}"
const BOUNDS_RE = /bounds=\{(-?\d+),(-?\d+),(-?\d+),(-?\d+)\}/;
// transform: "toDisplayTransform={ tx=1013.0000 ty=438.0000 }"
const TRANSFORM_RE = /toDisplayTransform=\{([^}]+)\}/;

// HWC layer table row (fixed-width columns):
// " Wallpaper BBQ wrapper 7_systemlock#79"
// "           1 |            0 |            0 |     DEVICE |          0 |    0    0 1080 2340 |    0.0    0.0 1440.0 3120.0 | ..."
const HWC_NAME_RE = /^\s+(\S.+)$/;
const HWC_DATA_RE = /^\s+(\d+)\s+\|\s+(\d+)\s+\|\s+(\d+)\s+\|\s+(\w+)\s+\|\s+(\d+)\s+\|\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)/;

// Layer hierarchy: " ├─ Display 0 name=\"...\"#49"
const HIERARCHY_RE = /^([ │├└─]+)\s+(.+?)#(\d+)\s+pid=(\w+)\s+uid=(\w+)/;

// LayerFE: "+ LayerFE (StatusBar$_3874#97)"
const LAYER_FE_RE = /^\+\s+LayerFE\s+\((.+)\)$/;
```

### 2.4 WindowManager Parser (`windowManagerParser.ts`)

Key regex patterns:

```typescript
// Window entry: "  Window #0 Window{8b68934 u0 ShellDropTarget}:"
const WINDOW_ENTRY_RE = /^\s+Window #(\d+) Window\{(\w+) u\d+ (.+?)\}:$/;
// Frames: "    Frames: parent=[0,0][1080,2340] display=[0,0][1080,2340] frame=[0,2205][1080,2340]..."
const FRAMES_RE = /Frames: parent=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\] display=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\] frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/;
// Visibility: "mViewVisibility=0x0" (0=VISIBLE, 4=INVISIBLE, 8=GONE)
const VIEW_VISIBILITY_RE = /mViewVisibility=(0x[0-9a-f]+)/;
// Window type: "ty=NAVIGATION_BAR" or "ty=2226"
const WINDOW_TYPE_RE = /ty=(\w+)/;
// hasSurface: "mHasSurface=true"
const HAS_SURFACE_RE = /mHasSurface=(true|false)/;
// isOnScreen/isVisible
const IS_ON_SCREEN_RE = /isOnScreen=(true|false)/;
const IS_VISIBLE_RE = /isVisible=(true|false)/;
// Provided insets
const PROVIDED_INSETS_RE = /InsetsFrameProvider: \{id=#(\w+), index=(\d+), type=(\w+), source=(\w+)/;
```

### 2.5 Logcat Event Parser (`logcatEventParser.ts`)

Parses timestamped events from logcat sections:

```typescript
// WindowManager Relayout: "11-25 11:41:10.501  1000  2458  7562 I WindowManager: Relayout Window{5c9d3a4 u0 StatusBar}: viewVisibility=0 req=1080x1 ty=2000 d0"
const WM_RELAYOUT_RE = /^(\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}).*I WindowManager: Relayout Window\{(\w+) u\d+ (.+?)\}: viewVisibility=(\d+) req=(\d+)x(\d+) ty=(\w+) d(\d+)/;

// VRI Relayout returned: "I VRI[StatusBar]@d8cf072: Relayout returned: old=(0,0,1080,84) new=(0,0,1080,1)"
const VRI_RELAYOUT_RE = /^(\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}).*VRI\[(.+?)\]@\w+: Relayout returned: old=\((-?\d+),(-?\d+),(-?\d+),(-?\d+)\) new=\((-?\d+),(-?\d+),(-?\d+),(-?\d+)\)/;
```

---

## 3. Backend API Design

### 3.1 REST Endpoints (added to `server/server.js`)

```
POST /api/window-visualizer/parse-dumpstate
  Body: { text: string } (or multipart file upload)
  Response: { snapshot: DisplaySnapshot, timeline: TimelineEvent[] }

POST /api/window-visualizer/parse-section
  Body: { text: string, section: 'surfaceflinger' | 'windowmanager' | 'logcat' }
  Response: { layers?: ..., windows?: ..., events?: ... }

GET  /api/window-visualizer/recording/status
  Response: { state: RecordingState }

POST /api/window-visualizer/recording/start
  Body: { deviceSerial: string, filters?: string[] }
  Response: { sessionId: string }

POST /api/window-visualizer/recording/stop
  Body: { sessionId: string }
  Response: { session: TimelineSession }

GET  /api/window-visualizer/recording/events/:sessionId
  Query: { since?: timestamp, limit?: number }
  Response: { events: TimelineEvent[] }
```

### 3.2 WebSocket for Real-time Streaming

Add `ws` package to server. Create a separate WebSocket handler module:

```
server/
  websocket/
    index.js                     # WebSocket server setup
    logcatStream.js              # ADB logcat child process manager
    eventEmitter.js              # Parse and emit structured events
```

**Protocol:**

```typescript
// Client -> Server
{ type: 'subscribe', sessionId: string }
{ type: 'unsubscribe', sessionId: string }

// Server -> Client
{ type: 'event', event: TimelineEvent }
{ type: 'snapshot', snapshot: DisplaySnapshot }
{ type: 'status', state: RecordingState }
{ type: 'error', message: string }
```

**ADB logcat streaming implementation:**

```javascript
// server/websocket/logcatStream.js
const { spawn } = require('child_process');

class LogcatStream {
  start(serial, filters) {
    // Run: adb -s <serial> logcat -v threadtime WindowManager:I VRI:I *:S
    this.process = spawn('adb', [
      '-s', serial, 'logcat', '-v', 'threadtime',
      'WindowManager:I', 'VRI:I', 'InsetsController:D', '*:S'
    ]);
    this.process.stdout.on('data', (chunk) => {
      // Parse each line, emit structured events
    });
  }

  stop() {
    this.process?.kill();
  }
}
```

For periodic dumpstate snapshots during recording, the server can run:
```
adb -s <serial> shell dumpsys SurfaceFlinger --list
adb -s <serial> shell dumpsys SurfaceFlinger --display-id <id>
adb -s <serial> shell dumpsys window windows
```

---

## 4. Frontend Component Architecture

### 4.1 Component Tree

```
WindowVisualizerPage (new page)
├── PageHeader (existing, reuse with new gradient)
├── InputPanel
│   ├── DumpstateUploader          # File upload / paste dumpstate text
│   ├── RecordingControls          # Start/stop/pause real-time recording
│   └── DeviceSelector             # Select ADB device for recording
├── VisualizationPanel
│   ├── TabNav                     # Switch between visualization modes
│   ├── LayerStackView             # SurfaceFlinger layer visualization (SVG)
│   │   ├── LayerStackCanvas       # Renders layer rects in z-order
│   │   └── LayerDetailPanel       # Selected layer properties
│   ├── WindowLayoutView           # WindowManager window frames (SVG)
│   │   ├── WindowFrameCanvas      # Renders window frame rects
│   │   └── WindowDetailPanel      # Selected window properties
│   ├── InsetsView                 # Enhanced version of existing InsetsCanvas
│   │   ├── InsetsCanvas           # (reuse existing component)
│   │   └── InsetsSourceList       # (moved from page to component)
│   ├── LayerHierarchyView         # Tree view of layer hierarchy
│   │   └── HierarchyTree          # Collapsible tree with search
│   └── CombinedView              # Overlay all visualizations on one canvas
│       └── CombinedCanvas         # Composites layers + windows + insets
├── TimelinePanel
│   ├── TimelineBar                # Horizontal scrollable timeline with events
│   ├── TimelineControls           # Play/pause/step/speed controls
│   ├── SnapshotThumbnails         # Miniature preview at each snapshot
│   └── EventList                  # Filterable event log below timeline
└── DetailSidebar
    ├── SnapshotSummary            # Display info, layer count, window count
    └── DiffView                   # Show differences between two snapshots
```

### 4.2 State Management

Use React Context + useReducer for the visualizer-specific state, with React Query for server data fetching.

```
src/contexts/WindowVisualizerContext.tsx
```

```typescript
interface WindowVisualizerState {
  // Data
  currentSession: TimelineSession | null;
  currentSnapshotIndex: number;
  snapshots: DisplaySnapshot[];

  // UI State
  activeTab: 'layers' | 'windows' | 'insets' | 'hierarchy' | 'combined';
  selectedLayerName: string | null;
  selectedWindowHash: string | null;
  hoveredElement: { type: 'layer' | 'window' | 'inset'; id: string } | null;

  // Timeline
  isPlaying: boolean;
  playbackSpeed: number;         // 0.5x, 1x, 2x, 4x
  timelineFilter: TimelineEventType[];

  // Recording
  recording: RecordingState;

  // View options
  showInvisibleLayers: boolean;
  showBounds: boolean;
  showLabels: boolean;
  opacity: number;
}

type WindowVisualizerAction =
  | { type: 'SET_SESSION'; session: TimelineSession }
  | { type: 'SET_SNAPSHOT_INDEX'; index: number }
  | { type: 'SELECT_LAYER'; name: string | null }
  | { type: 'SELECT_WINDOW'; hash: string | null }
  | { type: 'SET_TAB'; tab: string }
  | { type: 'TOGGLE_PLAYBACK' }
  | { type: 'SET_PLAYBACK_SPEED'; speed: number }
  | { type: 'ADD_EVENT'; event: TimelineEvent }
  | { type: 'SET_RECORDING_STATE'; state: RecordingState }
  // ... more actions
```

### 4.3 Data Flow

```
[Dumpstate File / Logcat Stream]
        │
        ▼
[Backend: Parse & Section]  ──→  REST/WebSocket
        │
        ▼
[Frontend: React Query / WebSocket Hook]
        │
        ▼
[WindowVisualizerContext (useReducer)]
        │
        ├──→ TimelinePanel (events, playback position)
        ├──→ VisualizationPanel (current snapshot data)
        └──→ DetailSidebar (selected element details)
```

---

## 5. Timeline System Design

### 5.1 Time-series Data Structure

The timeline operates on two levels:
1. **Snapshots**: Full display state at a point in time (from dumpstate or periodic ADB dumps)
2. **Events**: Individual change events between snapshots (from logcat)

```typescript
// Snapshot is a complete picture, events are deltas
// Timeline renders both: events as markers, snapshots as keyframes

interface TimelineData {
  snapshots: Array<{
    index: number;
    timestamp: Timestamp;
    snapshot: DisplaySnapshot;
  }>;
  events: TimelineEvent[];

  // Derived: time range
  startTime: Timestamp;
  endTime: Timestamp;
}
```

### 5.2 Playback Controls

```typescript
interface PlaybackState {
  isPlaying: boolean;
  currentTime: Timestamp;
  speed: number;              // 0.25, 0.5, 1, 2, 4
  mode: 'continuous' | 'step'; // continuous = auto-advance, step = manual
}
```

- **Continuous mode**: Timer advances `currentTime` at `speed` rate, nearest snapshot is rendered
- **Step mode**: Arrow keys / buttons advance to next/previous event or snapshot
- Timeline bar is scrubable: click/drag to seek to any time

### 5.3 Snapshot Diffing

For the DiffView component, compute differences between two snapshots:

```typescript
interface SnapshotDiff {
  addedLayers: string[];
  removedLayers: string[];
  changedLayers: Array<{
    name: string;
    changes: Array<{ field: string; from: string; to: string }>;
  }>;
  addedWindows: string[];
  removedWindows: string[];
  changedWindows: Array<{
    name: string;
    changes: Array<{ field: string; from: string; to: string }>;
  }>;
}

function diffSnapshots(a: DisplaySnapshot, b: DisplaySnapshot): SnapshotDiff;
```

---

## 6. Real-time Recording Architecture

### 6.1 Recording Flow

```
[User clicks "Start Recording"]
        │
        ▼
[Frontend] ──POST /api/window-visualizer/recording/start──→ [Backend]
        │                                                        │
        │                                     [Spawn: adb logcat process]
        │                                     [Spawn: periodic dumpsys snapshot (every 5s)]
        │                                                        │
[Subscribe via WebSocket] ←──── ws://localhost:3001/ws ────────→ [Parse logcat lines]
        │                                                        │
        ▼                                                        ▼
[Receive events in real-time]              [Buffer events, create snapshots]
[Append to timeline]                       [Store in memory / temp file]
[Render live visualization]
        │
        ▼
[User clicks "Stop Recording"]
        │
[POST /api/window-visualizer/recording/stop]
        │
[Kill adb processes, finalize session]
[Return complete TimelineSession]
```

### 6.2 Backend Recording Manager

```
server/services/
  recordingManager.js            # Manages active recording sessions
```

```javascript
class RecordingManager {
  sessions = new Map();          // sessionId -> RecordingSession

  startSession(serial, filters) {
    const session = {
      id: uuid(),
      serial,
      logcatProcess: null,
      snapshotInterval: null,
      events: [],
      snapshots: [],
      startTime: Date.now(),
    };

    // Start logcat stream
    session.logcatProcess = spawn('adb', ['-s', serial, 'logcat', ...]);
    session.logcatProcess.stdout.on('data', (data) => {
      const lines = data.toString().split('\n');
      for (const line of lines) {
        const event = parseLogcatLine(line);
        if (event) {
          session.events.push(event);
          this.broadcastEvent(session.id, event);
        }
      }
    });

    // Periodic snapshots
    session.snapshotInterval = setInterval(async () => {
      const snapshot = await this.captureSnapshot(serial);
      session.snapshots.push(snapshot);
      this.broadcastSnapshot(session.id, snapshot);
    }, 5000);

    this.sessions.set(session.id, session);
    return session.id;
  }

  async captureSnapshot(serial) {
    const [sfDump, wmDump] = await Promise.all([
      execAsync(`adb -s ${serial} shell dumpsys SurfaceFlinger`),
      execAsync(`adb -s ${serial} shell dumpsys window windows`),
    ]);
    // Parse both dumps into a DisplaySnapshot
    return parseLiveDump(sfDump.stdout, wmDump.stdout);
  }
}
```

### 6.3 Frontend WebSocket Hook

```typescript
// src/hooks/useRecordingStream.ts
export function useRecordingStream(sessionId: string | null) {
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [latestSnapshot, setLatestSnapshot] = useState<DisplaySnapshot | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    const ws = new WebSocket(`ws://localhost:3001/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ type: 'subscribe', sessionId }));
    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.type === 'event') {
        setEvents(prev => [...prev, data.event]);
      } else if (data.type === 'snapshot') {
        setLatestSnapshot(data.snapshot);
      }
    };
    wsRef.current = ws;
    return () => ws.close();
  }, [sessionId]);

  return { events, latestSnapshot };
}
```

---

## 7. File Structure

### 7.1 New Files to Create

```
src/
  types/
    surfaceFlingerTypes.ts       # SF layer types
    windowManagerTypes.ts        # WM window types
    timelineTypes.ts             # Timeline & recording types
    windowVisualizerTypes.ts     # Shared types, DisplaySnapshot

  pages/
    WindowVisualizerPage.tsx     # New page (replaces or extends InsetsVisualizerPage)

  contexts/
    WindowVisualizerContext.tsx   # State management

  hooks/
    useRecordingStream.ts        # WebSocket recording hook
    useTimelinePlayback.ts       # Timeline playback logic
    useSnapshotDiff.ts           # Snapshot diffing hook

  components/
    windowVisualizer/
      parsers/
        index.ts
        dumpstateParser.ts
        surfaceFlingerParser.ts
        windowManagerParser.ts
        logcatEventParser.ts
        shared.ts

      input/
        DumpstateUploader.tsx
        RecordingControls.tsx
        DeviceSelector.tsx

      visualization/
        LayerStackCanvas.tsx      # SVG rendering of SF layers
        WindowFrameCanvas.tsx     # SVG rendering of WM windows
        CombinedCanvas.tsx        # Overlay view
        LayerHierarchyTree.tsx    # Collapsible tree
        LayerDetailPanel.tsx      # Layer properties panel
        WindowDetailPanel.tsx     # Window properties panel

      timeline/
        TimelineBar.tsx           # Main timeline component
        TimelineControls.tsx      # Play/pause/speed
        EventList.tsx             # Filterable event log
        SnapshotThumbnails.tsx    # Mini previews

      shared/
        colors.ts                # Color scheme for layers/windows
        SnapshotSummary.tsx      # Summary card
        DiffView.tsx             # Snapshot diff viewer

  services/
    windowVisualizerApi.ts       # API client for backend endpoints

server/
  websocket/
    index.js                     # WebSocket server setup (ws package)
    logcatStream.js              # ADB logcat process manager
  services/
    recordingManager.js          # Recording session management
```

### 7.2 Modified Files

```
server/server.js                 # Add new REST endpoints, WebSocket initialization
src/config/branding.ts           # Add window-visualizer branding entry
src/App.tsx (or router config)   # Add route for new page
```

### 7.3 Existing Files (Unchanged)

```
src/components/insets/InsetsParser.ts    # Reused as-is
src/components/insets/InsetsCanvas.tsx   # Reused as-is (imported into InsetsView)
src/components/insets/insetColors.ts     # Reused as-is
src/types/insets.ts                      # Reused as-is
src/pages/InsetsVisualizerPage.tsx       # Kept as-is (original tool remains)
```

---

## 8. Integration Plan

### 8.1 Relationship with Existing Insets Visualizer

The existing InsetsVisualizerPage remains unchanged and accessible at `/insets-visualizer`. The new WindowVisualizerPage is a separate page at `/window-visualizer` that provides a superset of functionality.

The new page imports and reuses:
- `InsetsCanvas` component (rendered inside the InsetsView tab)
- `parseInsetsLog()` function (called when insets data is found in dumpstate)
- `insetTypeColors` (used for consistent inset coloring)
- All types from `src/types/insets.ts`

### 8.2 Navigation

Add a new card on the home page and a new nav entry:
- Name: "Window Visualizer"
- Route: `/window-visualizer`
- Gradient: Extend branding.ts with a new entry (blue-cyan gradient to match insets theme)

### 8.3 Phased Implementation

**Phase 1 - Parsers & Static Visualization (Backend + Frontend tasks #2, #3)**
1. Create type definitions
2. Implement dumpstate sectioner
3. Implement SurfaceFlinger parser (composition list + HWC layers + hierarchy)
4. Implement WindowManager parser (windows + frames)
5. Create LayerStackCanvas and WindowFrameCanvas components
6. Create basic WindowVisualizerPage with file upload and static visualization
7. Add REST endpoint for dumpstate parsing

**Phase 2 - Timeline & Playback (Frontend task #3)**
1. Implement logcat event parser
2. Create TimelineBar and TimelineControls components
3. Create EventList with filtering
4. Implement snapshot diffing
5. Build DiffView component

**Phase 3 - Real-time Recording (Backend task #2)**
1. Add WebSocket support to server
2. Implement RecordingManager
3. Create useRecordingStream hook
4. Build RecordingControls and DeviceSelector components
5. Wire up live visualization updates

**Phase 4 - Polish (UX task #4, QA task #5)**
1. Combined overlay view
2. Layer hierarchy tree with search
3. Keyboard shortcuts (arrow keys for stepping, space for play/pause)
4. Session export/import
5. Testing and code review

### 8.4 Dependencies

New npm packages needed:
- `ws` - WebSocket server (backend only, `npm install ws`)
- `uuid` - Session ID generation (backend, or use `crypto.randomUUID()`)

No new frontend packages needed; all visualization uses SVG (existing pattern), UI uses shadcn/ui (existing), state uses React Context (existing).
