import { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ToolGradient =
  | "peeka"
  | "p4"
  | "branch-wizard"
  | "insets"
  | "window-viz"
  | "log-filter"
  | "adc"
  | "tool";

interface PageHeaderProps {
  icon: ReactNode;
  title: string;
  descriptionKo: string;
  descriptionEn: string;
  gradient?: ToolGradient;
  rightContent?: ReactNode;
  badges?: ReactNode;
  className?: string;
}

const gradientClasses: Record<ToolGradient, string> = {
  peeka: "bg-gradient-peeka",
  p4: "bg-gradient-p4",
  "branch-wizard": "bg-gradient-branch-wizard",
  insets: "bg-gradient-insets",
  "window-viz": "bg-gradient-brand",
  "log-filter": "bg-gradient-log-filter",
  adc: "bg-gradient-adc",
  tool: "bg-gradient-tool",
};

export function PageHeader({
  icon,
  title,
  descriptionKo,
  descriptionEn,
  gradient = "tool",
  rightContent,
  badges,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn(
      "sticky top-0 z-40 border-b border-border bg-card/60 backdrop-blur supports-[backdrop-filter]:bg-card/60",
      className
    )}>
      <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={cn("p-2 rounded-lg", gradientClasses[gradient])}>
              {icon}
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
              <p className="text-muted-foreground text-xs">{descriptionKo}</p>
              <p className="text-muted-foreground text-xs">{descriptionEn}</p>
            </div>
          </div>
          {rightContent && (
            <div className="flex items-center gap-3">
              {rightContent}
            </div>
          )}
        </div>

        {badges && (
          <div className="flex items-center gap-2 mt-4">
            {badges}
          </div>
        )}
      </div>
    </div>
  );
}

export default PageHeader;
