import { useRef, useCallback, useMemo } from "react";
import type { TimelineEvent, TimelineEventType } from "@/types/timelineTypes";
import type { DisplaySnapshot } from "@/types/windowVisualizerTypes";

interface TimelineBarProps {
  events: TimelineEvent[];
  snapshots: DisplaySnapshot[];
  startTime: number;
  endTime: number;
  currentTime: number;
  onSeek: (time: number) => void;
  filter?: TimelineEventType[];
  className?: string;
}

const EVENT_TYPE_COLORS: Record<TimelineEventType, string> = {
  relayout: "#3b82f6",
  layer_change: "#f97316",
  insets_change: "#16a34a",
  visibility_change: "#8b5cf6",
  focus_change: "#f59e0b",
};

export default function TimelineBar({
  events,
  snapshots,
  startTime,
  endTime,
  currentTime,
  onSeek,
  filter,
  className,
}: TimelineBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const duration = endTime - startTime;

  const filteredEvents = useMemo(() => {
    if (!filter || filter.length === 0) return events;
    return events.filter((e) => filter.includes(e.type));
  }, [events, filter]);

  const timeToPercent = useCallback(
    (time: number) => {
      if (duration <= 0) return 0;
      return ((time - startTime) / duration) * 100;
    },
    [startTime, duration],
  );

  const handleTrackClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const percent = (e.clientX - rect.left) / rect.width;
      const time = startTime + percent * duration;
      onSeek(Math.max(startTime, Math.min(endTime, time)));
    },
    [startTime, duration, endTime, onSeek],
  );

  const currentPercent = timeToPercent(currentTime);

  return (
    <div className={className}>
      <div
        ref={trackRef}
        className="relative h-10 bg-muted rounded-md cursor-pointer overflow-hidden border border-border"
        onClick={handleTrackClick}
      >
        {/* Snapshot keyframes */}
        {snapshots.map((snap, i) => {
          const pct = timeToPercent(snap.timestamp);
          return (
            <div
              key={snap.id}
              className="absolute top-0 bottom-0 w-px bg-foreground/20"
              style={{ left: `${pct}%` }}
              title={`Snapshot ${i + 1}`}
            >
              <div className="absolute -top-0.5 -left-1 w-2 h-2 rounded-full bg-foreground/40" />
            </div>
          );
        })}

        {/* Event markers */}
        {filteredEvents.map((event) => {
          const pct = timeToPercent(event.timestamp);
          const color = EVENT_TYPE_COLORS[event.type];
          return (
            <div
              key={event.id}
              className="absolute bottom-1 w-1.5 h-1.5 rounded-full -translate-x-1/2"
              style={{ left: `${pct}%`, backgroundColor: color }}
              title={event.summary}
            />
          );
        })}

        {/* Current position indicator */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-primary z-10 pointer-events-none"
          style={{ left: `${currentPercent}%` }}
        >
          <div className="absolute -top-1 -left-1.5 w-3.5 h-3 bg-primary rounded-sm" />
        </div>
      </div>

      {/* Time labels */}
      <div className="flex justify-between mt-1 text-[10px] text-muted-foreground font-mono">
        <span>{formatTime(startTime)}</span>
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(endTime)}</span>
      </div>
    </div>
  );
}

function formatTime(timestamp: number): string {
  if (timestamp === 0) return "--:--:--";
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}.${String(date.getMilliseconds()).padStart(3, "0")}`;
}
