import { cn } from "@/lib/utils";

const BADGE = "rounded-md px-2 py-0.5 text-xs font-bold";

export function StateBadge({ sent, visible }: { sent: boolean; visible: boolean }) {
  return (
    <>
      <span
        className={cn(
          BADGE,
          sent ? "bg-success/10 text-success" : "bg-destructive text-destructive-foreground",
        )}
      >
        {sent ? "Enviada" : "Por enviar"}
      </span>
      {visible ? null : (
        <span className={cn(BADGE, "bg-stone-warm text-stone-warm-foreground")}>Oculta</span>
      )}
    </>
  );
}
