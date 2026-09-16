import { cn } from "@/lib/utils";

export type SummaryItem = {
  label: string;
  value: React.ReactNode;
};

export function SummaryList({
  items,
  className,
}: {
  items: readonly SummaryItem[];
  className?: string;
}) {
  return (
    <dl className={cn("divide-y divide-border rounded-xl border border-border bg-card", className)}>
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-1 p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {item.label}
          </dt>
          <dd className="text-base text-card-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
