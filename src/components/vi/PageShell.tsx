import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { ViLogo } from "./ViLogo";
import { cn } from "@/lib/utils";

export function PageShell({
  title,
  back,
  children,
  className,
}: {
  title?: string;
  back?: { to: string; label: string };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-screen-sm items-center gap-3 px-4">
          <Link
            to="/"
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="êvi — página inicial"
          >
            <ViLogo />
          </Link>
          {title ? (
            <span className="truncate text-sm font-medium text-muted-foreground">{title}</span>
          ) : null}
        </div>
      </header>

      <main className={cn("mx-auto w-full max-w-screen-sm flex-1 px-4 py-6", className)}>
        {back ? (
          <Link
            to={back.to}
            className="mb-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {back.label}
          </Link>
        ) : null}
        {children}
      </main>

      <footer className="border-t border-border bg-lime-wash">
        <div className="mx-auto w-full max-w-screen-sm px-4 py-6 text-xs leading-relaxed text-muted-foreground">
          A êvi não é uma aplicação da Câmara Municipal nem das Juntas de Freguesia. É um
          facilitador de comunicação entre cidadão e entidade, no concelho de Castelo de Vide.{" "}
          <Link to="/privacidade" className="font-semibold underline">
            Política de privacidade
          </Link>
        </div>
      </footer>
    </div>
  );
}
