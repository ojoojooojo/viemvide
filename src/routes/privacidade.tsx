import { createFileRoute } from "@tanstack/react-router";

import { PageShell } from "@/components/vi/PageShell";
import { canonical, CONTACT_EMAIL } from "@/lib/site";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Privacidade — êvi" },
      {
        name: "description",
        content: "Que dados a êvi recolhe, para que os usa, quem os recebe e quando são apagados.",
      },
      { property: "og:title", content: "Privacidade — êvi" },
      {
        property: "og:description",
        content: "Que dados a êvi recolhe, para que os usa, quem os recebe e quando são apagados.",
      },
    ],
    links: [canonical("/privacidade")],
  }),
  component: PrivacidadePage,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 space-y-3 text-base leading-relaxed text-foreground">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

const listClass = "list-disc space-y-2 pl-5";

function ContactLink() {
  return (
    <a className="font-semibold text-primary underline" href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  );
}

function PrivacidadePage() {
  return (
    <PageShell title="Privacidade" back={{ to: "/", label: "Início" }}>
      <h1 className="text-3xl font-extrabold text-foreground">Política de privacidade</h1>
      <p className="mt-4 text-base leading-relaxed">
        A êvi é um projecto independente, da responsabilidade da videvillage.
      </p>
      <p className="mt-3 text-base leading-relaxed">
        Contacto: <ContactLink />. Não é um serviço da Câmara Municipal nem das Juntas de Freguesia.
      </p>

      <Section title="Que dados recolhemos">
        <ul className={listClass}>
          <li>
            De todas as participações: categoria, descrição, local, data e, se as juntar,
            fotografias ou vídeos.
          </li>
          <li>Só se pedir para acompanhar: nome e email.</li>
        </ul>
        <p>
          Retiramos das fotografias os dados ocultos do telemóvel, como o local. Os vídeos são
          guardados como os enviar e podem incluir esses dados.
        </p>
      </Section>

      <Section title="Para que os usamos">
        <p>
          Para enviar a participação à entidade competente, mostrá-la no mapa e permitir-lhe
          acompanhá-la. Tratamos o nome e o email com o seu consentimento. Tratamos os restantes
          dados pelo interesse legítimo em comunicar problemas do espaço público e em prevenir
          abusos.
        </p>
      </Section>

      <Section title="O que fica público">
        <p>
          A categoria, a descrição, o local, a data e o número da participação, durante seis meses.
          O nome, o email e as fotografias nunca são publicados.
        </p>
        <p>
          Não escreva dados pessoais na descrição. Podemos ocultar participações que os contenham.
        </p>
      </Section>

      <Section title="Quem recebe os dados">
        <ul className={listClass}>
          <li>
            A entidade competente para o problema que escolheu (Câmara Municipal ou outra, conforme
            a lista da página inicial), incluindo o nome e o email, se os tiver indicado. Cada
            entidade conserva o que recebe segundo as suas próprias regras.
          </li>
          <li>
            A Junta de Freguesia do local, que recebe uma cópia para conhecimento, sem o nome, o
            email nem as fotografias.
          </li>
          <li>
            Os serviços técnicos que fazem funcionar a êvi: Lovable e Supabase (alojamento e base de
            dados), Resend (email) e Cloudflare (protecção contra robôs).
          </li>
          <li>O OpenStreetMap, que recebe o seu endereço IP ao mostrar o mapa.</li>
        </ul>
        <p>
          Alguns destes serviços podem tratar dados fora da União Europeia, com as garantias
          previstas na lei.
        </p>
      </Section>

      <Section title="Durante quanto tempo">
        <p>
          Apagamos da êvi o nome, o email, as fotografias e os vídeos 12 meses após a participação.
          A ligação para acompanhar deixa de funcionar na mesma altura. Os restantes dados ficam em
          arquivo, sem identificação.
        </p>
      </Section>

      <Section title="Os seus direitos">
        <p>
          Pode pedir acesso, correcção ou eliminação dos seus dados, opor-se ao seu uso ou retirar o
          consentimento, escrevendo para <ContactLink />. Respondemos no prazo de um mês.
        </p>
        <p>
          Pode também apresentar queixa à Comissão Nacional de Protecção de Dados, em{" "}
          <a
            className="font-semibold text-primary underline"
            href="https://www.cnpd.pt"
            target="_blank"
            rel="noreferrer"
          >
            www.cnpd.pt
          </a>
          .
        </p>
      </Section>
      <p className="mt-8 text-sm text-muted-foreground">Actualizada em 23 de Dezembro de 2026.</p>
    </PageShell>
  );
}
