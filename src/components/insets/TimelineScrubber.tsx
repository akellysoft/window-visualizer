import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Play, Pause, SkipBack, SkipForward, ChevronLeft, ChevronRight } from "lucide-react";

export interface TimelineEvent {
  /** Unique id for this event. */
  id: string;
  /** Timestamp in ms since recording start. */
  timestamp: number;
  /** Short label shown in the tooltip. */
  label: string;
  /** Category for color-coding the marker. */
  category?: "insets" | "layer" | "window" | "recording";
}

interface TimelineScrubberProps {
  /** Sorted array of timeline events. */
  events: TimelineEvent[];
  /** Total duration of the recording in ms. */
  durationMs: number;
  /** Current playback position in ms. */
  currentMs: number;
  /** Whether playback is running. */
  isPlaying: boolean;
  /** Called when user seeks to a new position. */
  onSeek: (ms: number) => void;
  /** Called when user toggles play/pause. */
  onPlayPause: () => void;
  /** Called when user clicks step backward. */
  onStepBack: () => void;
  /** Called when user clicks step forward. */
  onStepForward: () => void;
  className?: string;
}

const categoryColor: Record<string, string> = {
  insets: "#3b82f6",
  layer: "#22d3ee",
  window: "#a855f7",
  recording: "#f97316",
};

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const millis = Math.floor((ms % 1000) / 10);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(2, "0")}`;
}

export default function TimelineScrubber({
  events,
  durationMs,
  currentMs,
  isPlaying,
  onSeek,
  onPlayPause,
  onStepBack,
  onStepForward,
  className,
}: TimelineScrubberProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [hoveredMs, setHoveredMs] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const clampMs = useCallback(
    (ms: number) => Math.max(0, Math.min(durationMs, ms)),
    [durationMs],
  );

  const msFromPointer = useCallback(
    (clientX: number): number => {
      if (!trackRef.current) return 0;
      const rect = trackRef.current.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return Math.round(ratio * durationMs);
    },
    [durationMs],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      setIsDragging(true);
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      onSeek(clampMs(msFromPointer(e.clientX)));
    },
    [clampMs, msFromPointer, onSeek],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      const ms = msFromPointer(e.clientX);
      setHoveredMs(ms);
      if (isDragging) {
        onSeek(clampMs(ms));
      }
    },
    [clampMs, isDragging, msFromPointer, onSeek],
  );

  const handlePointerUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const progress = durationMs > 0 ? (currentMs / durationMs) * 100 : 0;

  return (
    <div className={`space-y-2 ${className ?? ""}`}>
      {/* Transport controls */}
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onStepBack} title="이전 이벤트 / Previous event">
          <SkipBack className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onSeek(clampMs(currentMs - 100))} title="100ms 뒤로 / Rewind 100ms">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={onPlayPause}
          title={isPlaying ? "일시정지 / Pause" : "재생 / Play"}
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onSeek(clampMs(currentMs + 100))} title="100ms 앞으로 / Forward 100ms">
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onStepForward} title="다음 이벤트 / Next event">
          <SkipForward className="h-4 w-4" />
        </Button>

        <div className="ml-auto flex items-center gap-2 text-xs font-mono text-muted-foreground">
          <span>{formatTime(currentMs)}</span>
          <span>/</span>
          <span>{formatTime(durationMs)}</span>
        </div>
      </div>

      {/* Track */}
      <TooltipProvider delayDuration={0}>
        <div
          ref={trackRef}
          className="relative h-8 cursor-pointer select-none rounded-md bg-muted/50 border border-border"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            setHoveredMs(null);
            if (isDragging) setIsDragging(false);
          }}
        >
          {/* Progress fill */}
          <div
            className="absolute inset-y-0 left-0 rounded-l-md bg-gradient-to-r from-blue-500/20 to-cyan-400/20"
            style={{ width: `${progress}%` }}
          />

          {/* Event markers */}
          {events.map((event) => {
            const x = durationMs > 0 ? (event.timestamp / durationMs) * 100 : 0;
            const color = categoryColor[event.category ?? "insets"] ?? categoryColor.insets;
            return (
              <Tooltip key={event.id}>
                <TooltipTrigger asChild>
                  <div
                    className="absolute top-1 bottom-1 w-0.5 rounded-full"
                    style={{ left: `${x}%`, backgroundColor: color }}
                  />
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  <div className="font-medium">{event.label}</div>
                  <div className="text-muted-foreground">{formatTime(event.timestamp)}</div>
                </TooltipContent>
              </Tooltip>
            );
          })}

          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-foreground z-10"
            style={{ left: `${progress}%` }}
          >
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-foreground ring-2 ring-background" />
          </div>

          {/* Hover indicator */}
          {hoveredMs !== null && !isDragging && (
            <div
              className="absolute top-0 bottom-0 w-px bg-muted-foreground/40 pointer-events-none"
              style={{ left: `${(hoveredMs / Math.max(1, durationMs)) * 100}%` }}
            />
          )}
        </div>
      </TooltipProvider>
    </div>
  );
}
