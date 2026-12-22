import {
  Lightbulb,
  Trash2,
  TreeDeciduous,
  Construction,
  Droplets,
  Signpost,
  Dog,
  CircleHelp,
  Armchair,
  type LucideIcon,
} from "lucide-react";

import { CATEGORY_IDS, CATEGORY_LABELS, type CategoryId } from "@/lib/categories";
import { cn } from "@/lib/utils";

const ICONS: Record<CategoryId, LucideIcon> = {
  "higiene-residuos": Trash2,
  "ruas-passeios": Construction,
  iluminacao: Lightbulb,
  "espacos-verdes": TreeDeciduous,
  equipamentos: Armchair,
  "agua-saneamento": Droplets,
  "estacionamento-sinalizacao": Signpost,
  animais: Dog,
  outro: CircleHelp,
};

export function CategoryPicker({
  value,
  onChange,
  legend = "Que tipo de problema viu?",
}: {
  value?: CategoryId | undefined;
  onChange?: ((id: CategoryId) => void) | undefined;
  legend?: string | undefined;
}) {
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-semibold text-foreground">{legend}</legend>
      <div className="grid grid-cols-2 gap-3">
        {CATEGORY_IDS.map((id) => {
          const Icon = ICONS[id];
          const selected = value === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange?.(id)}
              className={cn(
                "flex min-h-[104px] flex-col items-start justify-between gap-2 rounded-xl border-2 p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                selected
                  ? "border-primary bg-primary/10"
                  : "border-border bg-card hover:bg-secondary",
              )}
            >
              <Icon
                aria-hidden="true"
                className={cn("size-6", selected ? "text-primary" : "text-muted-foreground")}
              />
              <span className="text-sm font-semibold leading-snug text-foreground">
                {CATEGORY_LABELS[id]}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
