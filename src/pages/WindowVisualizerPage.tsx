import { useCallback, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  Layers, AppWindow, LayoutGrid, TreePine, Combine, Upload, FileText,
  Loader2, Eye, EyeOff, Tag, AlertCircle,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { WindowVisualizerProvider, useWindowVisualizer } from "@/contexts/WindowVisualizerContext";
import { uploadDumpstate, parseDumpstateText } from "@/services/api";
import LayerStackCanvas from "@/components/windowVisualizer/visualization/LayerStackCanvas";
import WindowFrameCanvas from "@/components/windowVisualizer/visualization/WindowFrameCanvas";
import LayerDetailPanel from "@/components/windowVisualizer/visualization/LayerDetailPanel";
import WindowDetailPanel from "@/components/windowVisualizer/visualization/WindowDetailPanel";
import LayerHierarchyTree from "@/components/windowVisualizer/visualization/LayerHierarchyTree";
import type { LayerHierarchyNode } from "@/types/surfaceFlingerTypes";
import type { HwcLayer } from "@/types/surfaceFlingerTypes";
import type { TimelineEvent } from "@/types/timelineTypes";
import type { ParseResult } from "@/services/api";

function WindowVisualizerContent() {
  const { state, dispatch, currentSnapshot } = useWindowVisualizer();
  const [logText, setLogText] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [hierarchy, setHierarchy] = useState<LayerHierarchyNode[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** Apply a backend parse result to the UI state. */
  const applyParseResult = useCallback(
    (result: ParseResult) => {
      dispatch({
        type: "SET_SESSION",
        session: {
          id: result.snapshot.id,
          startTime: result.snapshot.timestamp,
          endTime: result.snapshot.timestamp,
          events: result.timeline,
          snapshots: [result.snapshot],
        },
      });
      setEvents(result.timeline);
      setHierarchy(result.snapshot.layerHierarchy ? [result.snapshot.layerHierarchy] : []);
    },
    [dispatch],
  );

  /** Parse text via backend API. */
  const handleParse = useCallback(async () => {
    if (!logText.trim()) return;
    setIsParsing(true);
    setParseError(null);

    try {
      const result = await parseDumpstateText(logText);
      applyParseResult(result);
    } catch (e) {
      setParseError(e instanceof Error ? e.message : "Failed to parse dumpstate");
    } finally {
      setIsParsing(false);
    }
  }, [logText, applyParseResult]);

  /** Upload a file to backend for parsing. */
  const handleFileUploadToBackend = useCallback(
    async (file: File) => {
      setIsParsing(true);
      setParseError(null);
      setUploadProgress(0);

      try {
        const result = await uploadDumpstate(file, (percent) => {
          setUploadProgress(percent);
        });
        applyParseResult(result);
        setLogText(`[File uploaded: ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)]`);
      } catch (e) {
        setParseError(e instanceof Error ? e.message : "Failed to upload file");
      } finally {
        setIsParsing(false);
        setUploadProgress(null);
      }
    },
    [applyParseResult],
  );

  /** Handle file input change. */
  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      handleFileUploadToBackend(file);
      // Reset input so the same file can be selected again
      e.target.value = "";
    },
    [handleFileUploadToBackend],
  );

  /** Drag-and-drop handlers. */
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set false when leaving the card itself, not its children
    if (e.currentTarget === e.target) {
      setIsDragOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      const file = e.dataTransfer.files?.[0];
      if (!file) return;

      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext !== "txt" && ext !== "log") {
        setParseError("Only .txt and .log files are supported.");
        return;
      }

      handleFileUploadToBackend(file);
    },
    [handleFileUploadToBackend],
  );

  const handleClear = useCallback(() => {
    setLogText("");
    setEvents([]);
    setHierarchy([]);
    setParseError(null);
    dispatch({ type: "RESET" });
  }, [dispatch]);

  // Derived data from current snapshot
  const display = currentSnapshot?.display ?? { displayId: 0, resolution: { width: 1080, height: 2340 }, dpi: { x: 450, y: 450 }, rotation: 0 };
  const snapshotLayers = currentSnapshot?.layers as any[] | undefined;
  const snapshotWindows = currentSnapshot?.windows as any[] | undefined;
  const layers = snapshotLayers ?? [];
  const windows = snapshotWindows ?? [];

  // Convert layers to HwcLayer[] for LayerStackCanvas.
  // Backend returns HWC format (displayFrame/sourceCrop).
  // Frontend parser returns SurfaceFlingerLayer format (bounds).
  // Handle both formats.
  const hwcLayers: HwcLayer[] = useMemo(() => {
    if (!snapshotLayers) return [];
    return snapshotLayers.map((l: any, i: number) => ({
      name: l.name,
      zOrder: l.zOrder ?? i,
      windowType: l.windowType ?? (l.metadata?.windowType ? Number(l.metadata.windowType) : 0),
      layerClass: l.layerClass ?? 0,
      compositionType: (l.compositionType ?? "DEVICE") as HwcLayer["compositionType"],
      transform: typeof l.transform === "number" ? l.transform : 0,
      displayFrame: l.displayFrame ?? l.bounds ?? { left: 0, top: 0, right: 0, bottom: 0 },
      sourceCrop: l.sourceCrop ?? l.bounds ?? { left: 0, top: 0, right: 0, bottom: 0 },
      focused: l.focused ?? false,
      frameRateCompatibility: l.frameRateCompatibility ?? "",
    }));
  }, [snapshotLayers]);

  const selectedHwcLayer = hwcLayers.find((l) => l.name === state.selectedLayerName) ?? null;
  const selectedWindow = windows.find((w: any) => (w.windowHash ?? w.name) === state.selectedWindowHash) ?? null;

  const visibleWindowCount = windows.filter((w: any) => w.isVisible !== false).length;
  const visibleLayerCount = layers.filter((l: any) => !l.invisible).length;

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        icon={<Layers className="h-6 w-6 text-white" />}
        title="Window Visualizer"
        descriptionKo="Dumpstate/SurfaceFlinger/WindowManager 로그를 파싱하여 시각화합니다."
        descriptionEn="Parse and visualize Android windowing system logs."
        gradient="window-viz"
        badges={currentSnapshot ? (
          <>
            <Badge variant="outline" className="text-xs">
              {display.resolution.width}x{display.resolution.height}
            </Badge>
            <Badge variant="outline" className="text-xs">
              {visibleLayerCount} layers
            </Badge>
            <Badge variant="outline" className="text-xs">
              {visibleWindowCount} windows
            </Badge>
            {events.length > 0 && (
              <Badge variant="outline" className="text-xs">
                {events.length} events
              </Badge>
            )}
          </>
        ) : undefined}
      />

      <div className="max-w-7xl mx-auto px-6 py-8 space-y-4">
        {/* Input Panel with drag-and-drop */}
        <Card
          onDragOver={handleDragOver}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={
            isDragOver
              ? "border-2 border-dashed border-primary bg-primary/5 transition-colors"
              : "transition-colors"
          }
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Dumpstate Input
            </CardTitle>
            <CardDescription>
              Dumpstate 파일을 업로드하거나 드래그 앤 드롭 하세요. /
              Upload or drag-and-drop a dumpstate file, or paste dump text.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isDragOver ? (
              <div className="flex items-center justify-center py-12 text-primary font-medium">
                <Upload className="mr-2 h-6 w-6" />
                Drop dumpstate file here (.txt, .log)
              </div>
            ) : (
              <>
                <Textarea
                  value={logText}
                  onChange={(e) => setLogText(e.target.value)}
                  placeholder="여기에 dumpstate 텍스트를 붙여넣으세요. / Paste dumpstate text here."
                  className="min-h-[120px] font-mono text-xs"
                />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={handleParse} disabled={!logText.trim() || isParsing}>
                    {isParsing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Parsing...
                      </>
                    ) : (
                      "Parse"
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isParsing}
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    Upload File
                  </Button>
                  <Button variant="outline" onClick={handleClear} disabled={isParsing}>
                    Clear
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.log"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                </div>
              </>
            )}

            {/* Upload progress bar */}
            {uploadProgress !== null && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="h-2" />
              </div>
            )}

            {parseError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{parseError}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Visualization Panel */}
        {currentSnapshot && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Main visualization area */}
            <div className="lg:col-span-2">
              <Card>
                <CardContent className="pt-6">
                  <Tabs
                    value={state.activeTab}
                    onValueChange={(v) => dispatch({ type: "SET_TAB", tab: v as typeof state.activeTab })}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <TabsList>
                        <TabsTrigger value="layers" className="gap-1.5">
                          <Layers className="h-3.5 w-3.5" />
                          Layers
                        </TabsTrigger>
                        <TabsTrigger value="windows" className="gap-1.5">
                          <AppWindow className="h-3.5 w-3.5" />
                          Windows
                        </TabsTrigger>
                        <TabsTrigger value="hierarchy" className="gap-1.5">
                          <TreePine className="h-3.5 w-3.5" />
                          Hierarchy
                        </TabsTrigger>
                        <TabsTrigger value="combined" className="gap-1.5">
                          <Combine className="h-3.5 w-3.5" />
                          Combined
                        </TabsTrigger>
                      </TabsList>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => dispatch({ type: "TOGGLE_LABELS" })}
                        >
                          {state.showLabels ? <Tag className="h-3.5 w-3.5" /> : <Tag className="h-3.5 w-3.5 opacity-40" />}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => dispatch({ type: "TOGGLE_INVISIBLE_LAYERS" })}
                        >
                          {state.showInvisibleLayers ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 opacity-40" />}
                        </Button>
                      </div>
                    </div>

                    <TabsContent value="layers" className="mt-0">
                      <LayerStackCanvas
                        layers={hwcLayers}
                        display={display}
                        selectedLayer={state.selectedLayerName}
                        hoveredLayer={state.hoveredElement?.type === "layer" ? state.hoveredElement.id : null}
                        showLabels={state.showLabels}
                        showBounds={state.showBounds}
                        onLayerHover={(name) => dispatch({ type: "SET_HOVERED", element: name ? { type: "layer", id: name } : null })}
                        onLayerClick={(name) => dispatch({ type: "SELECT_LAYER", name })}
                      />
                      <div className="mt-4">
                        <p className="text-xs text-muted-foreground">
                          {layers.length} layers ({visibleLayerCount} visible) - z-order from bottom to top
                        </p>
                      </div>
                    </TabsContent>

                    <TabsContent value="windows" className="mt-0">
                      <WindowFrameCanvas
                        windows={windows}
                        display={display}
                        selectedWindow={state.selectedWindowHash}
                        hoveredWindow={state.hoveredElement?.type === "window" ? state.hoveredElement.id : null}
                        showLabels={state.showLabels}
                        onWindowHover={(hash) => dispatch({ type: "SET_HOVERED", element: hash ? { type: "window", id: hash } : null })}
                        onWindowClick={(hash) => dispatch({ type: "SELECT_WINDOW", hash })}
                      />
                      <div className="mt-4">
                        <p className="text-xs text-muted-foreground">
                          {windows.length} windows ({visibleWindowCount} visible{windows.some((w: any) => w.hasSurface !== undefined) ? `, ${windows.filter((w: any) => w.hasSurface).length} with surface` : ""})
                        </p>
                      </div>
                    </TabsContent>

                    <TabsContent value="hierarchy" className="mt-0">
                      {hierarchy.length > 0 ? (
                        <LayerHierarchyTree
                          hierarchy={hierarchy}
                          selectedLayerName={state.selectedLayerName}
                          onLayerSelect={(name) => dispatch({ type: "SELECT_LAYER", name })}
                        />
                      ) : (
                        <div className="text-center py-8 text-muted-foreground text-sm">
                          No layer hierarchy data found in the dump.
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="combined" className="mt-0">
                      <div className="relative">
                        <LayerStackCanvas
                          layers={hwcLayers}
                          display={display}
                          selectedLayer={state.selectedLayerName}
                          showLabels={false}
                          showBounds={state.showBounds}
                          onLayerHover={(name) => dispatch({ type: "SET_HOVERED", element: name ? { type: "layer", id: name } : null })}
                          onLayerClick={(name) => dispatch({ type: "SELECT_LAYER", name })}
                        />
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        Combined view: layers + windows overlaid
                      </p>
                    </TabsContent>
                  </Tabs>
                </CardContent>
              </Card>
            </div>

            {/* Detail Sidebar */}
            <div className="space-y-4">
              {/* Snapshot Summary */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <LayoutGrid className="h-4 w-4" />
                    Display Info
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="text-muted-foreground text-[11px]">Resolution</div>
                      <div className="font-mono">{display.resolution.width}x{display.resolution.height}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-[11px]">DPI</div>
                      <div className="font-mono">{display.dpi.x}x{display.dpi.y}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-[11px]">Rotation</div>
                      <div>{display.rotation * 90} deg</div>
                    </div>
                    {display.activeMode && (
                      <div>
                        <div className="text-muted-foreground text-[11px]">Refresh Rate</div>
                        <div>{display.activeMode.vsyncRate} Hz</div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Selected layer detail */}
              {selectedHwcLayer && (
                <LayerDetailPanel layer={selectedHwcLayer} />
              )}

              {/* Selected window detail */}
              {selectedWindow && (
                <WindowDetailPanel window={selectedWindow} />
              )}

              {/* Event list summary */}
              {events.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">
                      Relayout Events ({events.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="max-h-[300px] overflow-auto">
                    <div className="space-y-1">
                      {events.slice(0, 50).map((event) => (
                        <div key={event.id} className="text-[11px] font-mono py-1 border-b border-border/50 last:border-0">
                          <span className="text-muted-foreground">
                            {new Date(event.timestamp).toLocaleTimeString()}
                          </span>
                          {" "}
                          <span>{event.summary}</span>
                        </div>
                      ))}
                      {events.length > 50 && (
                        <div className="text-xs text-muted-foreground pt-1">
                          ...and {events.length - 50} more events
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WindowVisualizerPage() {
  return (
    <WindowVisualizerProvider>
      <WindowVisualizerContent />
    </WindowVisualizerProvider>
  );
}
