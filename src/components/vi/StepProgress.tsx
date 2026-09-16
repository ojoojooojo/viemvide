import { cn } from "@/lib/utils";

export function StepProgress({
  steps,
  current,
  className,
}: {
  steps: readonly string[];
  current: number;
  className?: string;
}) {
  const total = steps.length;
  const label = steps[current] ?? "";

  return (
    <div className={cn("space-y-2", className)}>
      <p className="text-sm font-medium text-muted-foreground">
        Passo {current + 1} de {total} · {label}
      </p>
      <ol
        className="flex items-center gap-1.5"
        aria-label={`Progresso: passo ${current + 1} de ${total}, ${label}`}
      >
        {steps.map((step, index) => (
          <li
            key={step}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              index < current && "bg-primary",
              index === current && "bg-accent",
              index > current && "bg-border",
            )}
          >
            <span className="sr-only">
              {step}
              {index < current ? " (concluído)" : index === current ? " (actual)" : " (por fazer)"}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function StepCard({
  title,
  help,
  children,
  className,
}: {
  title: string;
  help?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border bg-card p-5 shadow-sm",
        className,
      )}
    >
      <h2 className="text-xl font-bold text-card-foreground">{title}</h2>
      {help ? <p className="mt-1.5 text-sm text-muted-foreground">{help}</p> : null}
      {children ? <div className="mt-5 space-y-4">{children}</div> : null}
    </section>
  );
}
