import { useState } from "react";

import { ActionButton } from "@/components/vi/ActionButton";
import { StatusMessage } from "@/components/vi/StatusMessage";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { userMessage } from "@/lib/errors";

export type Confirmation = {
  title: string;
  description: string;
  action: string;
  details?: React.ReactNode;
  /** Se existir, é preciso escrever este texto para confirmar. */
  typeToConfirm?: string;
  danger?: boolean;
  run: () => Promise<unknown>;
};

/** Pede confirmação e mostra o erro sem fechar, para se poder tentar outra vez. */
export function ConfirmDialog({
  confirmation,
  onClose,
}: {
  confirmation: Confirmation | null;
  onClose: () => void;
}) {
  return (
    <AlertDialog open={confirmation !== null} onOpenChange={(open) => !open && onClose()}>
      {confirmation ? <Content confirmation={confirmation} onClose={onClose} /> : null}
    </AlertDialog>
  );
}

function Content({ confirmation, onClose }: { confirmation: Confirmation; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [typed, setTyped] = useState("");
  const { title, description, action, details, typeToConfirm, danger, run } = confirmation;
  const ready = !typeToConfirm || typed.trim().toUpperCase() === typeToConfirm.toUpperCase();

  const confirm = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await run();
      onClose();
    } catch (cause) {
      setError(userMessage(cause, "Não foi possível concluir. Tente novamente."));
      setBusy(false);
    }
  };

  return (
    <AlertDialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl">
      <AlertDialogHeader className="text-left">
        <AlertDialogTitle className="text-2xl font-extrabold leading-tight">
          {title}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-base text-foreground">
          {description}
        </AlertDialogDescription>
      </AlertDialogHeader>
      {details}
      {typeToConfirm ? (
        <label className="block space-y-1.5 text-sm font-semibold">
          <span>Escreva {typeToConfirm} para confirmar</span>
          <input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            className="min-h-[52px] w-full rounded-xl border border-input bg-background px-3 text-base font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      ) : null}
      {error ? (
        <StatusMessage tone="erro" title="Não foi possível">
          {error}
        </StatusMessage>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row-reverse">
        <ActionButton
          variant={danger ? "danger" : "primary"}
          disabled={busy || !ready}
          onClick={() => void confirm()}
        >
          {busy ? "Aguarde…" : action}
        </ActionButton>
        <ActionButton variant="secondary" disabled={busy} onClick={onClose}>
          Cancelar
        </ActionButton>
      </div>
    </AlertDialogContent>
  );
}
