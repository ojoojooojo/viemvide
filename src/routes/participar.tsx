import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";

import { PageShell } from "@/components/vi/PageShell";
import { ActionButton } from "@/components/vi/ActionButton";
import { StepProgress, StepCard } from "@/components/vi/StepProgress";
import { CategoryPicker } from "@/components/vi/CategoryPicker";
import { TextField, TextAreaField } from "@/components/vi/Field";
import { SummaryList } from "@/components/vi/SummaryList";
import { StatusMessage } from "@/components/vi/StatusMessage";

export const Route = createFileRoute("/participar")({
  head: () => ({
    meta: [
      { title: "Participar — Vi" },
      {
        name: "description",
        content:
          "Comunique em poucos passos um problema no espaço público de Castelo de Vide.",
      },
      { property: "og:title", content: "Participar — Vi" },
      {
        property: "og:description",
        content: "Diga onde é e o que se passa. A Vi envia à entidade destinatária.",
      },
    ],
  }),
  component: ParticiparPage,
});

const STEPS = [
  "Localização",
  "Categoria",
  "Descrição",
  "Fotografia",
  "Identificação",
  "Revisão",
] as const;

function ParticiparPage() {
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<string>();

  const isLast = step === STEPS.length - 1;

  return (
    <PageShell title="Participar" back={{ to: "/", label: "Início" }}>
      <StepProgress steps={STEPS} current={step} />

      <div className="mt-6">
        {step === 0 ? (
          <StepCard
            title="Onde é o problema?"
            help="Indique o local no mapa ou escreva a morada. A Vi identifica a freguesia por si."
          >
            <div
              role="img"
              aria-label="Selector de localização ainda indisponível"
              className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-stone-warm/40 text-center"
            >
              <MapPin aria-hidden="true" className="size-7 text-muted-foreground" />
              <p className="text-sm font-medium text-muted-foreground">
                Mapa de selecção em breve
              </p>
            </div>
            <TextField
              label="Morada ou ponto de referência"
              help="Por exemplo: Rua de Santa Maria, junto ao chafariz."
              placeholder="Escreva o local"
              disabled
            />
          </StepCard>
        ) : null}

        {step === 1 ? (
          <StepCard
            title="Que tipo de problema é?"
            help="Escolha a opção mais próxima. Se tiver dúvidas, escolha “Outro problema”."
          >
            <CategoryPicker value={category} onChange={setCategory} legend="Categorias" />
          </StepCard>
        ) : null}

        {step === 2 ? (
          <StepCard
            title="Descreva o problema"
            help="Escreva por palavras suas o que viu. Poucas linhas chegam."
          >
            <TextAreaField
              label="Descrição"
              help="Evite dados pessoais de outras pessoas."
              placeholder="O que se passa neste local?"
              disabled
            />
          </StepCard>
        ) : null}

        {step === 3 ? (
          <StepCard
            title="Fotografia ou vídeo"
            help="Ajuda a entidade a perceber o problema. É opcional."
          >
            <div className="flex min-h-[140px] items-center justify-center rounded-xl border-2 border-dashed border-border bg-stone-warm/40 p-4 text-center text-sm font-medium text-muted-foreground">
              Adicionar ficheiros em breve
            </div>
            <StatusMessage tone="info" title="As fotografias não são públicas">
              Os ficheiros originais ficam privados e são enviados apenas à entidade
              destinatária.
            </StatusMessage>
          </StepCard>
        ) : null}

        {step === 4 ? (
          <StepCard
            title="Quer identificar-se?"
            help="Não é obrigatório. Se deixar o email, pode acompanhar a participação."
          >
            <TextField label="Nome" optional placeholder="O seu nome" disabled />
            <TextField
              label="Email"
              optional
              type="email"
              help="Serve apenas para lhe enviarmos a ligação de acompanhamento."
              placeholder="nome@exemplo.pt"
              disabled
            />
          </StepCard>
        ) : null}

        {step === 5 ? (
          <StepCard
            title="Confirme antes de enviar"
            help="Verifique os dados. Depois, a participação é enviada directamente à entidade destinatária."
          >
            <SummaryList
              items={[
                { label: "Localização", value: "—" },
                { label: "Freguesia", value: "—" },
                { label: "Categoria", value: "—" },
                { label: "Descrição", value: "—" },
                { label: "Fotografia", value: "—" },
                { label: "Identificação", value: "—" },
              ]}
            />
            <StatusMessage tone="aviso" title="Envio ainda não disponível">
              Esta é a estrutura do fluxo. O envio será activado numa fase seguinte.
            </StatusMessage>
          </StepCard>
        ) : null}
      </div>

      <div className="mt-6 space-y-3">
        <ActionButton
          variant="accent"
          onClick={() => setStep((s) => Math.min(s + 1, STEPS.length - 1))}
          disabled={isLast}
        >
          {isLast ? "Enviar participação" : "Continuar"}
        </ActionButton>

        {step > 0 ? (
          <ActionButton variant="secondary" onClick={() => setStep((s) => Math.max(s - 1, 0))}>
            Voltar atrás
          </ActionButton>
        ) : (
          <ActionButton asChild variant="secondary">
            <Link to="/">Cancelar</Link>
          </ActionButton>
        )}
      </div>
    </PageShell>
  );
}
