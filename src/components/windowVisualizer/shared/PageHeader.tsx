import { type ReactNode } from "react";

interface PageHeaderProps {
  icon: ReactNode;
  title: string;
  descriptionKo: string;
  descriptionEn: string;
  rightContent?: ReactNode;
  className?: string;
}

export default function PageHeader({
  icon,
  title,
  descriptionKo,
  descriptionEn,
  rightContent,
  className,
}: PageHeaderProps) {
  return (
    <div className={`sticky top-0 z-40 border-b border-border bg-card/60 backdrop-blur supports-[backdrop-filter]:bg-card/60 ${className ?? ""}`}>
      <div className="max-w-7xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-brand">
              {icon}
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
              <p className="text-muted-foreground text-xs">{descriptionKo}</p>
              <p className="text-muted-foreground text-xs">{descriptionEn}</p>
            </div>
          </div>
          {rightContent && (
            <div className="flex items-center gap-3">{rightContent}</div>
          )}
        </div>
      </div>
    </div>
  );
}
