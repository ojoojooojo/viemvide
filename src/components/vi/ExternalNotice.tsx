import { useState } from "react";
import { Check, Copy, ExternalLink, Phone } from "lucide-react";

import { ActionButton } from "@/components/vi/ActionButton";
import type { External } from "@/lib/external";

/** Formas de contactar directamente uma entidade. */
export function ExternalContacts({
  external,
  variant = "secondary",
}: {
  external: External;
  variant?: "accent" | "secondary";
}) {
  return (
    <div className="space-y-3">
      {external.links.map((link) => (
        <ActionButton key={link.url} asChild variant={variant}>
          <a href={link.url}>
            <ExternalLink aria-hidden="true" />
            {link.label}
          </a>
        </ActionButton>
      ))}
      {external.phone ? (
        <div>
          <ActionButton asChild variant={external.links.length > 0 ? "secondary" : variant}>
            <a href={`tel:+351${external.phone.number.replace(/\s/g, "")}`}>
              <Phone aria-hidden="true" />
              Ligar {external.phone.number}
            </a>
          </ActionButton>
          <p className="mt-1.5 text-center text-sm text-muted-foreground">{external.phone.note}</p>
        </div>
      ) : null}
      {external.others.map((text) => (
        <p key={text} className="text-sm">
          {text}
        </p>
      ))}
    </div>
  );
}

/** Copia um texto: a descrição e o local, ou um email enviado. */
export function CopyDetails({
  text,
  label = "Copiar a descrição e o local",
  done = "Descrição e local copiados",
}: {
  text: string;
  label?: string;
  done?: string;
}) {
  const [state, setState] = useState<"inicio" | "copiado" | "falhou">("inicio");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copiado");
    } catch {
      setState("falhou");
    }
  };
  return (
    <div>
      <ActionButton variant="secondary" onClick={() => void copy()}>
        {state === "copiado" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {state === "copiado" ? "Copiado" : label}
      </ActionButton>
      <p className="sr-only" role="status">
        {state === "copiado" ? done : ""}
      </p>
      {state === "falhou" ? (
        <p className="mt-2 whitespace-pre-wrap rounded-xl bg-secondary p-4 text-sm [overflow-wrap:anywhere]">
          {text}
        </p>
      ) : null}
    </div>
  );
}
