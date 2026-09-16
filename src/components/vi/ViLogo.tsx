import { cn } from "@/lib/utils";

/**
 * Logótipo Vi — um "V" simples que sugere ao mesmo tempo
 * uma marca de verificação e a ponta de um pin de localização.
 */
export function ViMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={cn("size-8", className)}
    >
      <path
        d="M7 8 L16 26 L25 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ViLogo({
  className,
  markClassName,
}: {
  className?: string;
  markClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <ViMark className={cn("size-7 text-primary", markClassName)} />
      <span className="text-xl font-extrabold tracking-tight text-foreground">Vi</span>
    </span>
  );
}
