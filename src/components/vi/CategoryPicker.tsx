import { useEffect, useRef, useState } from "react";
import {
  Armchair,
  ArrowLeft,
  Cable,
  ChevronRight,
  CircleHelp,
  Construction,
  Dog,
  Droplets,
  Landmark,
  Leaf,
  Lightbulb,
  Signpost,
  Trash2,
  TreeDeciduous,
  type LucideIcon,
} from "lucide-react";

import { CATEGORIES, findCategory, type CategoryNode } from "@/lib/categories";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  "higiene-residuos": Trash2,
  iluminacao: Lightbulb,
  "postes-cabos": Cable,
  "ruas-passeios": Construction,
  "estacionamento-sinalizacao": Signpost,
  "agua-saneamento": Droplets,
  "espacos-verdes": TreeDeciduous,
  natureza: Leaf,
  animais: Dog,
  equipamentos: Armchair,
  patrimonio: Landmark,
  outro: CircleHelp,
};

const parentOf = (id: string) => (id.includes("/") ? id.slice(0, id.lastIndexOf("/")) : "");

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

/** Lista de categorias: cada toque abre as opções seguintes, até à opção final. */
export function CategoryPicker({
  value,
  onChange,
}: {
  value?: string | undefined;
  onChange: (id: string | undefined) => void;
}) {
  const [openId, setOpenId] = useState(() => parentOf(value ?? ""));
  const open = findCategory(openId);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Ao mudar de nível, quem usa leitor de ecrã fica no início da nova lista
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [openId]);

  const goTo = (id: string) => {
    moved.current = true;
    setOpenId(id);
    onChange(undefined);
  };
  const choose = (node: CategoryNode) =>
    node.children.length > 0 ? goTo(node.id) : onChange(node.id);

  if (!open) {
    return (
      <div role="group" aria-label="Categorias" className="grid grid-cols-2 gap-3">
        {CATEGORIES.map((node) => {
          const Icon = ICONS[node.id] ?? CircleHelp;
          const selected = value === node.id;
          return (
            <button
              key={node.id}
              type="button"
              {...(node.children.length === 0 ? { "aria-pressed": selected } : {})}
              onClick={() => choose(node)}
              className={cn(
                "flex min-h-[104px] flex-col items-start justify-between gap-2 rounded-xl border-2 p-3 text-left transition-colors",
                FOCUS,
                selected ? "border-primary bg-flag" : "border-border bg-card hover:bg-secondary",
              )}
            >
              <Icon aria-hidden="true" className="size-6 text-primary" />
              <span className="text-sm font-bold leading-snug text-foreground">{node.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const parent = findCategory(parentOf(open.id));
  return (
    <div role="group" aria-label={open.label}>
      <button
        type="button"
        onClick={() => goTo(parentOf(open.id))}
        className={cn(
          "inline-flex min-h-[44px] items-center gap-2 text-sm font-bold text-primary",
          FOCUS,
        )}
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {parent ? parent.label : "Todas as categorias"}
      </button>
      <h3 ref={heading} tabIndex={-1} className="mb-3 mt-1 text-xl font-extrabold outline-none">
        {open.label}
      </h3>
      <ul className="space-y-2">
        {open.children.map((node) => {
          const selected = value === node.id;
          const final = node.children.length === 0;
          return (
            <li key={node.id}>
              <button
                type="button"
                {...(final ? { "aria-pressed": selected } : {})}
                onClick={() => choose(node)}
                className={cn(
                  "flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left text-base font-bold leading-snug transition-colors",
                  FOCUS,
                  selected ? "border-primary bg-flag" : "border-border bg-card hover:bg-secondary",
                )}
              >
                {node.label}
                {final ? null : (
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-primary" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
