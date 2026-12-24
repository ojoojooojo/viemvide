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

export type ExternalId = "e-redes" | "ip" | "meo" | "aaa" | "estacionamento" | "ccdr";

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
  estacionamento: {
    name: "GNR",
    the: "a",
    to: "à",
    explanation:
      "Uma denúncia de estacionamento leva a matrícula e o nome de quem a faz, dados que a êvi não pede. Há uma aplicação gratuita para isso, a Denúncia de Estacionamento: junta as fotografias, escreve a denúncia e prepara o envio à autoridade. Não é da êvi nem da GNR: foi criada por um cidadão.",
    links: [
      {
        url: "https://play.google.com/store/apps/details?id=com.form.parking.violation",
        label: "Instalar no Android",
      },
      {
        url: "https://apps.apple.com/pt/app/den%C3%BAncia-estacionamento/id1560564781",
        label: "Instalar no iPhone",
      },
    ],
    phone: { number: "245 901 314", note: "posto da GNR de Castelo de Vide" },
    others: [
      "Se o veículo impede a passagem agora, ou se a aplicação não conseguir enviar, ligue para o posto. A versão para iPhone é de 2021 e tem queixas de falhas.",
      "Na êvi, não escreva a matrícula: a descrição é pública.",
    ],
  },
  ccdr: {
    name: "CCDR Alentejo",
    the: "a",
    to: "à",
    explanation:
      "É a CCDR Alentejo que acompanha o património classificado. O seu site só indica contactos gerais, sem um próprio para denúncias de património.",
    links: [
      { url: "https://www.ccdr-a.gov.pt/app_on/", label: "Ir para os contactos da CCDR Alentejo" },
    ],
    phone: { number: "266 740 300", note: "geral, rede fixa nacional" },
    others: [
      "Por email: geral@ccdr-a.gov.pt.",
      "Em Portalegre: Av. Pio XII, lote 8, 3.º, 7300-073 Portalegre.",
    ],
  },
};
