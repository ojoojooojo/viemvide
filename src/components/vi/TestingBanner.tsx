import { IN_TESTING } from "@/lib/site";

/** Diz a quem visita que, por agora, nada chega às entidades. */
export function TestingBanner() {
  if (!IN_TESTING) return null;

  return (
    <div
      role="note"
      className="bg-primary px-4 py-3 text-center text-sm leading-snug text-primary-foreground"
    >
      <strong>Aplicação em testes.</strong> Os emails não são enviados às entidades.
    </div>
  );
}
