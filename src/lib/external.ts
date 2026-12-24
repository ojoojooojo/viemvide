/**
 * Casos em que a êvi não envia nada: a entidade não tem um email para isso, ou
 * o email não é o meio certo (uma avaria comunica-se por telefone). A pessoa é
 * encaminhada e fica a saber porquê. Só contactos publicados pelas entidades.
 */
export type External = {
  name: string;
  /** Artigos: "Isto é com a …", "Falta comunicar à …". */
  the: "a" | "as";
  to: "à" | "às";
  /** O que falta e o que há, em linguagem simples. */
  explanation: string;
  links: { url: string; label: string }[];
  phone?: { number: string; note: string };
  /** Outras formas de contacto confirmadas. */
  others: string[];
};

export type ExternalId = "e-redes" | "ip" | "meo" | "aaa";

export const EXTERNAL: Record<ExternalId, External> = {
  "e-redes": {
    name: "E-REDES",
    the: "a",
    to: "à",
    explanation: "A E-REDES não publica um email para comunicar avarias. Recebe-as no seu site.",
    links: [{ url: "https://balcaodigital.e-redes.pt/home", label: "Ir para o site da E-REDES" }],
    phone: { number: "800 506 506", note: "grátis, 24 horas" },
    others: [],
  },
  ip: {
    name: "Infraestruturas de Portugal",
    the: "a",
    to: "à",
    explanation:
      "A Infraestruturas de Portugal não publica um email para estes casos. Recebe-os no seu Portal do Cliente.",
    links: [
      {
        url: "https://cliente.infraestruturasdeportugal.pt/PortaldoCliente",
        label: "Ir para o site da Infraestruturas de Portugal",
      },
    ],
    phone: { number: "212 879 555", note: "24 horas, rede fixa nacional" },
    others: [
      "Ao balcão ou por carta: Av. do Bonfim, 7300-067 Portalegre. Marque o atendimento pelo 212 879 000.",
    ],
  },
  meo: {
    name: "MEO",
    the: "a",
    to: "à",
    links: [],
    explanation:
      "Não encontrámos um email nem um formulário da MEO para comunicar postes e cabos. A empresa indica um número de telefone.",
    phone: { number: "800 200 096", note: "problemas em postes e cabos da MEO" },
    others: [
      "Se o poste ou o cabo tiver o nome de outra empresa, contacte essa empresa.",
      "Também pode dirigir-se a uma loja MEO.",
    ],
  },
  aaa: {
    name: "Águas do Alto Alentejo",
    the: "as",
    to: "às",
    explanation:
      "As avarias comunicam-se por telefone, ao piquete da Águas do Alto Alentejo. Um email podia ser lido tarde de mais.",
    links: [],
    phone: { number: "800 500 509", note: "piquete de avarias, grátis" },
    others: [
      "Para outros assuntos: 808 500 510 ou geral@aguasdoaltoalentejo.pt.",
      "Morada: Praça da República, Edifício do Mercado Municipal, 1.º andar, 7400-232 Ponte de Sor.",
    ],
  },
};
