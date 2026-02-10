import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Circle, Square, Wifi, WifiOff } from "lucide-react";
import type { RecordingState } from "@/types/timelineTypes";

interface RecordingControlsProps {
  recording: RecordingState;
  wsConnected: boolean;
  onStartRecording: () => void;
  onStopRecording: () => void;
  className?: string;
}

export default function RecordingControls({
  recording,
  wsConnected,
  onStartRecording,
  onStopRecording,
  className,
}: RecordingControlsProps) {
  const isRecording = recording.status === "recording";
  const isIdle = recording.status === "idle" || recording.status === "stopped";

  return (
    <div className={`flex items-center gap-2 ${className ?? ""}`}>
      {isIdle ? (
        <Button
          variant="outline"
          size="sm"
          onClick={onStartRecording}
          disabled={!wsConnected}
          className="text-red-600 hover:text-red-700 hover:border-red-300"
        >
          <Circle className="h-3 w-3 mr-1.5 fill-red-500 text-red-500" />
          녹화 시작
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={onStopRecording}
          className="text-red-600 hover:text-red-700 hover:border-red-300"
        >
          <Square className="h-3 w-3 mr-1.5 fill-red-500 text-red-500" />
          녹화 중지
        </Button>
      )}

      {isRecording && (
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
          </span>
          <Badge variant="outline" className="text-[10px] h-5 font-mono">
            {recording.eventCount} events
          </Badge>
        </div>
      )}

      <div className="ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
        {wsConnected ? (
          <>
            <Wifi className="h-3 w-3 text-green-500" />
            <span>연결됨</span>
          </>
        ) : (
          <>
            <WifiOff className="h-3 w-3 text-red-400" />
            <span>미연결</span>
          </>
        )}
      </div>
    </div>
  );
}
