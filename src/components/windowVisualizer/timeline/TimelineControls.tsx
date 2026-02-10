import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Pause, SkipBack, SkipForward, ChevronLeft, ChevronRight } from "lucide-react";

interface TimelineControlsProps {
  isPlaying: boolean;
  speed: number;
  currentIndex: number;
  totalSnapshots: number;
  onPlayPause: () => void;
  onSpeedChange: (speed: number) => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onSkipToStart: () => void;
  onSkipToEnd: () => void;
  className?: string;
}

const SPEED_OPTIONS = [0.25, 0.5, 1, 2, 4];

export default function TimelineControls({
  isPlaying,
  speed,
  currentIndex,
  totalSnapshots,
  onPlayPause,
  onSpeedChange,
  onStepBack,
  onStepForward,
  onSkipToStart,
  onSkipToEnd,
  className,
}: TimelineControlsProps) {
  return (
    <div className={`flex items-center gap-2 ${className ?? ""}`}>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={onSkipToStart} title="처음으로">
          <SkipBack className="h-3.5 w-3.5" />
        </Button>
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={onStepBack} title="이전 스냅샷">
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={onPlayPause} title={isPlaying ? "일시정지" : "재생"}>
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </Button>
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={onStepForward} title="다음 스냅샷">
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={onSkipToEnd} title="끝으로">
          <SkipForward className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex items-center gap-1">
        {SPEED_OPTIONS.map((s) => (
          <Button
            key={s}
            variant={speed === s ? "default" : "ghost"}
            size="sm"
            className="h-6 px-1.5 text-[10px] font-mono"
            onClick={() => onSpeedChange(s)}
          >
            {s}x
          </Button>
        ))}
      </div>

      <Badge variant="outline" className="ml-auto text-[10px] h-5 px-1.5 font-mono">
        {currentIndex + 1} / {totalSnapshots}
      </Badge>
    </div>
  );
}
