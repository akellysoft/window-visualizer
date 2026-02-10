import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { TimelineEvent, TimelineEventType } from "@/types/timelineTypes";
import { Filter } from "lucide-react";

interface EventListProps {
  events: TimelineEvent[];
  filter?: TimelineEventType[];
  onFilterChange?: (filter: TimelineEventType[]) => void;
  onEventClick?: (event: TimelineEvent) => void;
  className?: string;
}

const EVENT_TYPE_LABELS: Record<TimelineEventType, string> = {
  relayout: "Relayout",
  layer_change: "Layer",
  insets_change: "Insets",
  visibility_change: "Visibility",
  focus_change: "Focus",
};

const EVENT_TYPE_COLORS: Record<TimelineEventType, string> = {
  relayout: "bg-blue-100 text-blue-700 border-blue-200",
  layer_change: "bg-orange-100 text-orange-700 border-orange-200",
  insets_change: "bg-green-100 text-green-700 border-green-200",
  visibility_change: "bg-purple-100 text-purple-700 border-purple-200",
  focus_change: "bg-yellow-100 text-yellow-700 border-yellow-200",
};

const ALL_EVENT_TYPES: TimelineEventType[] = [
  "relayout",
  "layer_change",
  "insets_change",
  "visibility_change",
  "focus_change",
];

export default function EventList({
  events,
  filter = [],
  onFilterChange,
  onEventClick,
  className,
}: EventListProps) {
  const [showFilters, setShowFilters] = useState(false);

  const filteredEvents = useMemo(() => {
    if (filter.length === 0) return events;
    return events.filter((e) => filter.includes(e.type));
  }, [events, filter]);

  const toggleFilter = (type: TimelineEventType) => {
    if (!onFilterChange) return;
    const next = filter.includes(type)
      ? filter.filter((t) => t !== type)
      : [...filter, type];
    onFilterChange(next);
  };

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs text-muted-foreground">
          {filteredEvents.length}개 이벤트
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-[11px]"
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter className="h-3 w-3 mr-1" />
          필터
        </Button>
      </div>

      {showFilters && (
        <div className="flex flex-wrap gap-1 mb-2">
          {ALL_EVENT_TYPES.map((type) => (
            <Badge
              key={type}
              variant={filter.length === 0 || filter.includes(type) ? "default" : "outline"}
              className={`text-[10px] cursor-pointer ${filter.includes(type) ? EVENT_TYPE_COLORS[type] : ""}`}
              onClick={() => toggleFilter(type)}
            >
              {EVENT_TYPE_LABELS[type]}
            </Badge>
          ))}
        </div>
      )}

      <ScrollArea className="h-[250px]">
        <div className="space-y-0.5">
          {filteredEvents.map((event) => (
            <div
              key={event.id}
              className="flex items-start gap-2 p-1.5 rounded hover:bg-accent cursor-pointer text-[11px]"
              onClick={() => onEventClick?.(event)}
            >
              <Badge
                variant="outline"
                className={`text-[9px] h-4 px-1 shrink-0 mt-0.5 ${EVENT_TYPE_COLORS[event.type]}`}
              >
                {EVENT_TYPE_LABELS[event.type]}
              </Badge>
              <div className="min-w-0 flex-1">
                <div className="truncate">{event.summary}</div>
                <div className="text-muted-foreground font-mono text-[10px]">
                  {formatTimestamp(event.timestamp)}
                </div>
              </div>
            </div>
          ))}
          {filteredEvents.length === 0 && (
            <div className="text-center text-muted-foreground py-8 text-xs">
              이벤트가 없습니다.
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function formatTimestamp(ts: number): string {
  if (ts === 0) return "--:--:--";
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}.${String(d.getMilliseconds()).padStart(3, "0")}`;
}
