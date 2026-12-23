/**
 * Entidades sem email público para participações. Só contactos publicados por
 * elas: a êvi não envia nada, encaminha a pessoa e diz-lhe o que existe.
 */
export type External = {
  name: string;
  /** O que falta e o que há, em linguagem simples. */
  explanation: string;
  site?: { url: string; label: string };
  phone?: { number: string; note: string };
  /** Outras formas de contacto confirmadas. */
  others: string[];
};

export type ExternalId = "e-redes" | "ip" | "meo";

export const EXTERNAL: Record<ExternalId, External> = {
  "e-redes": {
    name: "E-REDES",
    explanation: "A E-REDES não publica um email para comunicar avarias. Recebe-as no seu site.",
    site: { url: "https://balcaodigital.e-redes.pt/home", label: "Ir para o site da E-REDES" },
    phone: { number: "800 506 506", note: "grátis, 24 horas" },
    others: [],
  },
  ip: {
    name: "Infraestruturas de Portugal",
    explanation:
      "A Infraestruturas de Portugal não publica um email para estes casos. Recebe-os no seu Portal do Cliente.",
    site: {
      url: "https://cliente.infraestruturasdeportugal.pt/PortaldoCliente",
      label: "Ir para o site da Infraestruturas de Portugal",
    },
    phone: { number: "212 879 555", note: "24 horas, rede fixa nacional" },
    others: [
      "Ao balcão ou por carta: Av. do Bonfim, 7300-067 Portalegre. Marque o atendimento pelo 212 879 000.",
    ],
  },
  meo: {
    name: "MEO",
    explanation:
      "Não encontrámos um email nem um formulário da MEO para comunicar postes e cabos. A empresa indica um número de telefone.",
    phone: { number: "800 200 096", note: "problemas em postes e cabos da MEO" },
    others: [
      "Se o poste ou o cabo tiver o nome de outra empresa, contacte essa empresa.",
      "Também pode dirigir-se a uma loja MEO.",
    ],
  },
};
