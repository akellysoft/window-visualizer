import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Circle, Square, Loader2, Wifi, WifiOff } from "lucide-react";

export type RecordingState = "idle" | "connecting" | "recording" | "stopping";
export type ConnectionState = "connected" | "disconnected" | "connecting";

interface RecordingControlsProps {
  recordingState: RecordingState;
  connectionState: ConnectionState;
  elapsedMs: number;
  eventCount: number;
  deviceLabel?: string;
  onStartRecording: () => void;
  onStopRecording: () => void;
  className?: string;
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function RecordingControls({
  recordingState,
  connectionState,
  elapsedMs,
  eventCount,
  deviceLabel,
  onStartRecording,
  onStopRecording,
  className,
}: RecordingControlsProps) {
  const isRecording = recordingState === "recording";
  const isBusy = recordingState === "connecting" || recordingState === "stopping";
  const canRecord = connectionState === "connected" && recordingState === "idle";

  return (
    <div className={`flex items-center gap-3 ${className ?? ""}`}>
      {/* Connection indicator */}
      <div className="flex items-center gap-1.5 text-xs">
        {connectionState === "connected" ? (
          <Wifi className="h-3.5 w-3.5 text-green-500" />
        ) : connectionState === "connecting" ? (
          <Loader2 className="h-3.5 w-3.5 text-muted-foreground animate-spin" />
        ) : (
          <WifiOff className="h-3.5 w-3.5 text-destructive" />
        )}
        {deviceLabel && (
          <span className="text-muted-foreground">{deviceLabel}</span>
        )}
      </div>

      {/* Record / Stop button */}
      {isRecording ? (
        <Button
          variant="destructive"
          size="sm"
          onClick={onStopRecording}
          className="gap-2"
        >
          <Square className="h-3 w-3 fill-current" />
          중지 / Stop
        </Button>
      ) : (
        <Button
          variant="default"
          size="sm"
          onClick={onStartRecording}
          disabled={!canRecord || isBusy}
          className="gap-2"
        >
          {isBusy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Circle className="h-3 w-3 fill-red-500 text-red-500" />
          )}
          {recordingState === "connecting"
            ? "연결 중..."
            : recordingState === "stopping"
              ? "중지 중..."
              : "녹화 시작 / Record"}
        </Button>
      )}

      {/* Recording status */}
      {isRecording && (
        <div className="flex items-center gap-2">
          <Badge variant="destructive" className="gap-1.5 animate-pulse">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-white" />
            REC
          </Badge>
          <span className="text-xs font-mono text-muted-foreground">
            {formatElapsed(elapsedMs)}
          </span>
          <span className="text-xs text-muted-foreground">
            {eventCount} events
          </span>
        </div>
      )}
    </div>
  );
}
