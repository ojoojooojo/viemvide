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

import { cn } from "@/lib/utils";

export type Category = {
  id: string;
  label: string;
  icon: LucideIcon;
};

export const CATEGORIES: readonly Category[] = [
  { id: "iluminacao", label: "Iluminação pública", icon: Lightbulb },
  { id: "residuos", label: "Lixo e resíduos", icon: Trash2 },
  { id: "arvores", label: "Árvores e vegetação", icon: TreeDeciduous },
  { id: "pavimento", label: "Pavimento e calçada", icon: Construction },
  { id: "agua", label: "Água e saneamento", icon: Droplets },
  { id: "sinalizacao", label: "Sinalização", icon: Signpost },
  { id: "animais", label: "Animais", icon: Dog },
  { id: "outro", label: "Outro problema", icon: CircleHelp },
];

export function CategoryPicker({
  value,
  onChange,
  legend = "Que tipo de problema viu?",
}: {
  value?: string | undefined;
  onChange?: ((id: string) => void) | undefined;
  legend?: string | undefined;
}) {
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-semibold text-foreground">{legend}</legend>
      <div className="grid grid-cols-2 gap-3">
        {CATEGORIES.map((category) => {
          const Icon = category.icon;
          const selected = value === category.id;
          return (
            <button
              key={category.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange?.(category.id)}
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
                {category.label}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
