import { cn } from "@/lib/utils";

const BADGE = "rounded-md px-2 py-0.5 text-xs font-bold";

export function StateBadge({
  sent,
  visible,
  external,
}: {
  sent: boolean;
  visible: boolean;
  external: string | null;
}) {
  return (
    <>
      <span
        className={cn(
          BADGE,
          external
            ? "bg-secondary text-secondary-foreground"
            : sent
              ? "bg-success/10 text-success"
              : "bg-destructive text-destructive-foreground",
        )}
      >
        {external ? `Encaminhada: ${external}` : sent ? "Enviada" : "Por enviar"}
      </span>
      {visible ? null : (
        <span className={cn(BADGE, "bg-stone-warm text-stone-warm-foreground")}>Oculta</span>
      )}
    </>
  );
}
