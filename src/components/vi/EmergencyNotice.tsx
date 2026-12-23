import { cn } from "@/lib/utils";

/** A êvi só envia emails: ninguém garante uma resposta imediata. */
export function EmergencyNotice({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm leading-relaxed text-foreground",
        className,
      )}
    >
      <strong>
        Em caso de perigo, ligue{" "}
        <a href="tel:112" className="underline">
          112
        </a>
        .
      </strong>{" "}
      A êvi não é um serviço de urgência.
    </p>
  );
}
