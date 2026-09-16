import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Index,
});

// Scaffold vazio — as páginas e componentes chegam nas próximas fases.
function Index() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <span className="text-4xl font-semibold tracking-tight text-foreground">Vi</span>
    </div>
  );
}
