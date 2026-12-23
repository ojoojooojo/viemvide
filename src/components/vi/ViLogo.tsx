import { cn } from "@/lib/utils";

/** Marca «êvi»: só a palavra, sempre em minúsculas. */
export function ViLogo({ className }: { className?: string }) {
  return (
    <span className={cn("text-2xl font-extrabold tracking-tight text-primary", className)}>
      êvi
    </span>
  );
}
