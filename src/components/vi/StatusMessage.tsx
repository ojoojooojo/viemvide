import { CheckCircle2, AlertTriangle, XCircle, Info } from "lucide-react";

import { cn } from "@/lib/utils";

type Tone = "sucesso" | "aviso" | "erro" | "info";

const toneMap = {
  sucesso: {
    icon: CheckCircle2,
    label: "Sucesso",
    classes: "border-success/40 bg-success/10 text-success",
  },
  aviso: {
    icon: AlertTriangle,
    label: "Aviso",
    classes: "border-warning/40 bg-warning/10 text-warning",
  },
  erro: {
    icon: XCircle,
    label: "Erro",
    classes: "border-destructive/40 bg-destructive/10 text-destructive",
  },
  info: {
    icon: Info,
    label: "Informação",
    classes: "border-primary/30 bg-primary/10 text-primary",
  },
} as const;

export function StatusMessage({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: Tone;
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { icon: Icon, label, classes } = toneMap[tone];

  return (
    <div
      role={tone === "erro" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-xl border p-4", classes, className)}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="space-y-1">
        <p className="text-sm font-semibold">
          <span className="sr-only">{label}: </span>
          {title}
        </p>
        {children ? (
          <div className="text-sm text-foreground/80">{children}</div>
        ) : null}
      </div>
    </div>
  );
}
