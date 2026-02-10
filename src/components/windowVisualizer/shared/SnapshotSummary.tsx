import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Monitor, Layers, AppWindow, Clock } from "lucide-react";
import type { DisplaySnapshot } from "@/types/windowVisualizerTypes";

interface SnapshotSummaryProps {
  snapshot: DisplaySnapshot;
  className?: string;
}

export default function SnapshotSummary({ snapshot, className }: SnapshotSummaryProps) {
  const { display, layers, windows } = snapshot;
  const visibleLayers = layers.filter((l) => !l.invisible);

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Monitor className="h-4 w-4" />
          스냅샷 요약
          <span className="text-muted-foreground font-normal text-xs">
            / Snapshot Summary
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="grid grid-cols-3 gap-3">
          <div className="flex items-center gap-1.5">
            <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
            <div>
              <div className="text-muted-foreground text-[10px]">Display</div>
              <div className="font-mono">
                {display.resolution.width}x{display.resolution.height}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-muted-foreground" />
            <div>
              <div className="text-muted-foreground text-[10px]">Layers</div>
              <div>
                {visibleLayers.length}
                {layers.length !== visibleLayers.length && (
                  <span className="text-muted-foreground"> / {layers.length}</span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <AppWindow className="h-3.5 w-3.5 text-muted-foreground" />
            <div>
              <div className="text-muted-foreground text-[10px]">Windows</div>
              <div>{windows.length}</div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1">
          {display.activeMode && (
            <Badge variant="outline" className="text-[10px]">
              {display.activeMode.vsyncRate} Hz
            </Badge>
          )}
          {display.dpi.x > 0 && (
            <Badge variant="outline" className="text-[10px]">
              {Math.round(display.dpi.x)} DPI
            </Badge>
          )}
          <Badge variant="outline" className="text-[10px]">
            Rotation {display.rotation}
          </Badge>
          <Badge variant="outline" className="text-[10px]">
            {snapshot.source}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5 text-muted-foreground text-[10px]">
          <Clock className="h-3 w-3" />
          {new Date(snapshot.timestamp).toLocaleString("ko-KR")}
        </div>
      </CardContent>
    </Card>
  );
}
