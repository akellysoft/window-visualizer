export const insetTypeColors: Record<string, { stroke: string; fill: string }> = {
  displayCutout: { stroke: "#0ea5e9", fill: "rgba(14, 165, 233, 0.3)" },
  statusBars: { stroke: "#16a34a", fill: "rgba(22, 163, 74, 0.28)" },
  navigationBars: { stroke: "#2563eb", fill: "rgba(37, 99, 235, 0.28)" },
  systemGestures: { stroke: "#f97316", fill: "rgba(249, 115, 22, 0.28)" },
  mandatorySystemGestures: { stroke: "#a855f7", fill: "rgba(168, 85, 247, 0.28)" },
  tappableElement: { stroke: "#f59e0b", fill: "rgba(245, 158, 11, 0.28)" },
};

export const insetFallbackColor = { stroke: "#94a3b8", fill: "rgba(148, 163, 184, 0.22)" };

export const insetTypeDescriptions: Record<string, string> = {
  displayCutout: "노치/펀치홀 등 디스플레이 컷아웃 영역",
  statusBars: "상단 상태바 영역",
  navigationBars: "하단 내비게이션 바 영역",
  systemGestures: "시스템 제스처가 예약된 영역",
  mandatorySystemGestures: "필수 시스템 제스처 영역",
  tappableElement: "터치 가능한 요소가 있어야 하는 영역",
};
