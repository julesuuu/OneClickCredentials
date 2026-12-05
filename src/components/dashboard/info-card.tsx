import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface InfoRow {
  label: string;
  value: string;
}

interface InfoCardProps {
  title: string;
  icon: LucideIcon;
  rows: InfoRow[];
}

export function InfoCard({ title, icon: Icon, rows }: InfoCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="h-4 w-4 text-muted-foreground" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-start justify-between gap-4 text-sm"
          >
            <span className="text-muted-foreground">{row.label}</span>
            <span className="min-w-0 wrap-anywhere text-right font-medium">
              {row.value}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
