import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Clock } from "lucide-react";
import TimelineScrubber from "@/components/insets/TimelineScrubber";
import type { TimelineEvent } from "@/components/insets/TimelineScrubber";

interface TimelineViewProps {
  events: TimelineEvent[];
  durationMs: number;
  currentMs: number;
  isPlaying: boolean;
  onSeek: (ms: number) => void;
  onPlayPause: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onSelectEvent?: (event: TimelineEvent) => void;
  className?: string;
}

const categoryLabels: Record<string, { label: string; color: string }> = {
  insets: { label: "Insets", color: "bg-blue-500" },
  layer: { label: "Layer", color: "bg-cyan-400" },
  window: { label: "Window", color: "bg-purple-500" },
  recording: { label: "Recording", color: "bg-orange-500" },
};

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  const millis = Math.floor((ms % 1000) / 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(millis).padStart(2, "0")}`;
}

export default function TimelineView({
  events,
  durationMs,
  currentMs,
  isPlaying,
  onSeek,
  onPlayPause,
  onStepBack,
  onStepForward,
  onSelectEvent,
  className,
}: TimelineViewProps) {
  return (
    <div className={`space-y-4 ${className ?? ""}`}>
      {/* Scrubber */}
      <TimelineScrubber
        events={events}
        durationMs={durationMs}
        currentMs={currentMs}
        isPlaying={isPlaying}
        onSeek={onSeek}
        onPlayPause={onPlayPause}
        onStepBack={onStepBack}
        onStepForward={onStepForward}
      />

      {/* Event list */}
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Clock className="h-4 w-4" />
            이벤트 목록 / Event Log
          </div>
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
            {events.length}
          </Badge>
        </div>

        <ScrollArea className="h-[300px]">
          <div className="divide-y divide-border">
            {events.map((event) => {
              const cat = categoryLabels[event.category ?? "insets"] ?? categoryLabels.insets;
              const isAtCurrent = Math.abs(event.timestamp - currentMs) < 50;

              return (
                <button
                  key={event.id}
                  className={`w-full text-left flex items-center gap-3 px-3 py-2 hover:bg-muted/40 transition-colors ${
                    isAtCurrent ? "bg-accent" : ""
                  }`}
                  onClick={() => {
                    onSeek(event.timestamp);
                    onSelectEvent?.(event);
                  }}
                >
                  {/* Category dot */}
                  <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${cat.color}`} />

                  {/* Timestamp */}
                  <span className="text-[10px] font-mono text-muted-foreground w-16 shrink-0">
                    {formatTime(event.timestamp)}
                  </span>

                  {/* Label */}
                  <span className="text-xs truncate flex-1">{event.label}</span>

                  {/* Category badge */}
                  <Badge variant="outline" className="text-[9px] px-1 py-0 shrink-0">
                    {cat.label}
                  </Badge>
                </button>
              );
            })}

            {events.length === 0 && (
              <div className="py-8 text-center text-xs text-muted-foreground">
                이벤트 없음 / No events recorded
              </div>
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
