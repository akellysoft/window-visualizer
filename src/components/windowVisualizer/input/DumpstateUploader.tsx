import { useState, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Upload, FileText, Clipboard, X, AlertCircle, Loader2 } from "lucide-react";
import { uploadDumpstate, parseDumpstateText } from "@/services/api";
import type { DisplaySnapshot } from "@/types/windowVisualizerTypes";
import type { TimelineEvent } from "@/types/timelineTypes";

interface DumpstateUploaderProps {
  onParsed: (snapshot: DisplaySnapshot, events: TimelineEvent[]) => void;
  className?: string;
}

export default function DumpstateUploader({ onParsed, className }: DumpstateUploaderProps) {
  const [rawText, setRawText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** Parse text via backend API. */
  const handleParse = useCallback(
    async (text: string) => {
      if (!text.trim()) {
        setErrors(["입력 텍스트가 비어있습니다."]);
        return;
      }
      setIsLoading(true);
      setErrors([]);
      setWarnings([]);

      try {
        const result = await parseDumpstateText(text);
        if (result.snapshot.layers.length === 0 && result.snapshot.windows.length === 0) {
          setErrors(["파싱 가능한 레이어 또는 윈도우 데이터를 찾지 못했습니다."]);
          setWarnings(result.warnings);
          setIsLoading(false);
          return;
        }
        setWarnings(result.warnings);
        onParsed(result.snapshot, result.timeline);
      } catch (err) {
        setErrors([`파싱 오류: ${err instanceof Error ? err.message : String(err)}`]);
      } finally {
        setIsLoading(false);
      }
    },
    [onParsed],
  );

  /** Upload a file to backend for parsing. */
  const handleFileUploadToBackend = useCallback(
    async (file: File) => {
      setIsLoading(true);
      setErrors([]);
      setWarnings([]);
      setUploadProgress(0);

      try {
        const result = await uploadDumpstate(file, (percent) => {
          setUploadProgress(percent);
        });

        if (result.snapshot.layers.length === 0 && result.snapshot.windows.length === 0) {
          setErrors(["파싱 가능한 레이어 또는 윈도우 데이터를 찾지 못했습니다."]);
          setWarnings(result.warnings);
          return;
        }

        setWarnings(result.warnings);
        setRawText(`[File uploaded: ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)]`);
        onParsed(result.snapshot, result.timeline);
      } catch (err) {
        setErrors([`업로드 오류: ${err instanceof Error ? err.message : String(err)}`]);
      } finally {
        setIsLoading(false);
        setUploadProgress(null);
      }
    },
    [onParsed],
  );

  /** Handle file input change. */
  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      handleFileUploadToBackend(file);
      e.target.value = "";
    },
    [handleFileUploadToBackend],
  );

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      setRawText(text);
      handleParse(text);
    } catch {
      setErrors(["클립보드에서 텍스트를 읽을 수 없습니다."]);
    }
  }, [handleParse]);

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
        setErrors([".txt 또는 .log 파일만 지원됩니다."]);
        return;
      }

      handleFileUploadToBackend(file);
    },
    [handleFileUploadToBackend],
  );

  return (
    <Card
      className={`${className ?? ""} ${
        isDragOver
          ? "border-2 border-dashed border-primary bg-primary/5 transition-colors"
          : "transition-colors"
      }`}
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <FileText className="h-4 w-4" />
          Dumpstate 입력
          <span className="text-muted-foreground font-normal text-xs">
            / Dumpstate Input
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isDragOver ? (
          <div className="flex items-center justify-center py-8 text-primary font-medium">
            <Upload className="mr-2 h-5 w-5" />
            파일을 여기에 놓으세요 (.txt, .log)
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
              >
                <Upload className="h-3.5 w-3.5 mr-1" />
                파일 업로드
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handlePaste}
                disabled={isLoading}
              >
                <Clipboard className="h-3.5 w-3.5 mr-1" />
                클립보드 붙여넣기
              </Button>
              {rawText && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRawText("");
                    setErrors([]);
                    setWarnings([]);
                  }}
                >
                  <X className="h-3.5 w-3.5 mr-1" />
                  초기화
                </Button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.log"
                className="hidden"
                onChange={handleFileUpload}
              />
            </div>

            <Textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Dumpstate 텍스트를 여기에 붙여넣으세요...&#10;&#10;adb bugreport 또는 dumpsys SurfaceFlinger / dumpsys window windows 출력을 지원합니다."
              rows={6}
              className="font-mono text-xs"
            />

            <Button
              onClick={() => handleParse(rawText)}
              disabled={isLoading || !rawText.trim()}
              className="w-full"
              size="sm"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  파싱 중...
                </>
              ) : (
                "파싱 실행"
              )}
            </Button>
          </>
        )}

        {/* Upload progress bar */}
        {uploadProgress !== null && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>업로드 중...</span>
              <span>{uploadProgress}%</span>
            </div>
            <Progress value={uploadProgress} className="h-2" />
          </div>
        )}

        {errors.length > 0 && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {errors.map((err, i) => (
                <div key={i}>{err}</div>
              ))}
            </AlertDescription>
          </Alert>
        )}

        {warnings.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {warnings.map((warn, i) => (
              <Badge key={i} variant="outline" className="text-[10px] text-yellow-600 border-yellow-300">
                {warn}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
