import { useState } from "react";

import { ActionButton } from "@/components/vi/ActionButton";
import { TextField } from "@/components/vi/Field";
import { StatusMessage } from "@/components/vi/StatusMessage";
import { CATEGORY_IDS, CATEGORY_LABELS, isCategoryId, type CategoryId } from "@/lib/categories";

export type EntityDraft = {
  name: string;
  email: string;
  categories: string[];
  everywhere: boolean;
  parishes: string[];
};

const toggled = (list: string[], value: string) =>
  list.includes(value) ? list.filter((other) => other !== value) : [...list, value];

function problemWith(draft: EntityDraft) {
  if (draft.name.trim().length < 2) return "Indique o nome da entidade.";
  if (!/^\S+@\S+\.\S+$/.test(draft.email.trim())) return "Indique um email válido.";
  if (draft.categories.length === 0) return "Escolha pelo menos uma categoria.";
  if (!draft.everywhere && draft.parishes.length === 0) {
    return "Escolha pelo menos uma freguesia, ou todo o concelho.";
  }
  return undefined;
}

export function EntityForm({
  initial,
  parishes,
  onSubmit,
  onCancel,
}: {
  initial: EntityDraft;
  parishes: string[];
  onSubmit: (draft: EntityDraft & { categories: CategoryId[] }) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [problem, setProblem] = useState<string>();
  const change = (values: Partial<EntityDraft>) => setDraft((old) => ({ ...old, ...values }));

  return (
    <form
      noValidate
      className="mt-4 space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        const found = problemWith(draft);
        setProblem(found);
        if (!found) onSubmit({ ...draft, categories: draft.categories.filter(isCategoryId) });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Nome"
          value={draft.name}
          maxLength={160}
          autoComplete="off"
          onChange={(event) => change({ name: event.target.value })}
        />
        <TextField
          label="Email"
          type="email"
          value={draft.email}
          maxLength={200}
          autoComplete="off"
          onChange={(event) => change({ email: event.target.value })}
        />
      </div>

      <fieldset>
        <legend className="text-sm font-semibold">Onde</legend>
        <Check
          label="Todo o concelho"
          checked={draft.everywhere}
          onChange={() => change({ everywhere: !draft.everywhere })}
        />
        {draft.everywhere ? null : (
          <div className="grid sm:grid-cols-3">
            {parishes.map((name) => (
              <Check
                key={name}
                label={name}
                checked={draft.parishes.includes(name)}
                onChange={() => change({ parishes: toggled(draft.parishes, name) })}
              />
            ))}
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">Que problemas recebe</legend>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORY_IDS.map((id) => (
            <Check
              key={id}
              label={CATEGORY_LABELS[id]}
              checked={draft.categories.includes(id)}
              onChange={() => change({ categories: toggled(draft.categories, id) })}
            />
          ))}
        </div>
      </fieldset>

      {problem ? <StatusMessage tone="erro" title={problem} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <ActionButton type="submit">Rever e guardar</ActionButton>
        <ActionButton type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </ActionButton>
      </div>
    </form>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="size-5 shrink-0 accent-[var(--color-primary)]"
      />
      {label}
    </label>
  );
}
