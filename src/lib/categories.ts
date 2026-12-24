import { EXTERNAL, type ExternalId } from "@/lib/external";

/**
 * Árvore de categorias: a mesma lista serve o formulário, o mapa, os emails, a
 * gestão e a validação. A pessoa vai escolhendo até chegar a uma opção final.
 *
 * O identificador é o caminho ("iluminacao/avaria"). Pode mudar-se o texto à
 * vontade; um identificador já usado não se muda, porque está na base de dados.
 */
type Node = {
  id: string;
  label: string;
  /** O assunto em poucas palavras, para listar competências. */
  topic?: string;
  children?: readonly Node[];
  /** A êvi não envia: a pessoa é encaminhada para a entidade. */
  external?: ExternalId;
  /** Aviso de segurança, mostrado ao escolher. */
  warning?: string;
  /** Segue para o SEPNA, uma linha nacional: precisa do sítio bem explicado. */
  sepna?: boolean;
  /** Estacionamento: há também uma aplicação para a denúncia formal. */
  parking?: boolean;
};

const ELECTRIC_WARNING =
  "Não toque nem se aproxime de postes ou cabos caídos. Se houver perigo, ligue 112.";

const TREE = [
  {
    id: "higiene-residuos",
    label: "Lixo e limpeza",
    children: [
      {
        id: "contentor",
        topic: "contentores do lixo",
        label: "Contentor do lixo cheio, estragado ou em falta",
      },
      { id: "ecoponto", topic: "ecopontos", label: "Ecoponto cheio ou estragado" },
      {
        id: "monos",
        topic: "recolha de monos",
        label: "Móveis ou electrodomésticos deixados na rua",
      },
      { id: "limpeza", topic: "limpeza das ruas", label: "Rua ou espaço público por limpar" },
      {
        id: "despejo",
        topic: "lixo despejado em terrenos",
        label: "Lixo ou entulho despejado num terreno",
        sepna: true,
      },
    ],
  },
  {
    id: "iluminacao",
    label: "Iluminação pública",
    children: [
      {
        id: "avaria",
        topic: "avarias na iluminação pública",
        label: "Candeeiro apagado, a piscar ou estragado",
        external: "e-redes",
      },
      { id: "insuficiente", topic: "ruas com pouca luz", label: "Rua que precisa de mais luz" },
    ],
  },
  {
    id: "postes-cabos",
    label: "Postes e cabos",
    children: [
      {
        id: "electricidade",
        topic: "postes e cabos eléctricos",
        label: "Electricidade",
        external: "e-redes",
        warning: ELECTRIC_WARNING,
      },
      {
        id: "telecomunicacoes",
        topic: "postes e cabos de telecomunicações",
        label: "Telefone, televisão ou internet",
        external: "meo",
        warning: ELECTRIC_WARNING,
      },
    ],
  },
  {
    id: "ruas-passeios",
    label: "Ruas, estradas e caminhos",
    children: [
      {
        id: "municipal",
        topic: "ruas, passeios e caminhos municipais",
        label: "Rua da vila, estrada ou caminho municipal",
        children: [
          { id: "piso", topic: "piso das ruas", label: "Buraco ou piso estragado" },
          { id: "passeio", topic: "passeios e calçada", label: "Passeio ou calçada estragados" },
          { id: "obstaculo", topic: "passagens obstruídas", label: "Passagem obstruída" },
          { id: "valeta", topic: "bermas e valetas", label: "Berma ou valeta por limpar" },
        ],
      },
      {
        id: "nacional",
        topic: "estradas nacionais fora da vila",
        label: "Estrada nacional fora da vila (EN246, EN246-1, ER246, IP2)",
        external: "ip",
      },
      {
        id: "ferrovia",
        topic: "linha de comboio",
        label: "Linha de comboio ou estação",
        external: "ip",
      },
    ],
  },
  {
    id: "estacionamento-sinalizacao",
    label: "Trânsito e sinalização",
    children: [
      { id: "sinal", topic: "sinais de trânsito", label: "Sinal em falta, tapado ou estragado" },
      { id: "marcas", topic: "marcas no chão", label: "Passadeira ou marcas no chão apagadas" },
      {
        id: "estacionamento",
        topic: "estacionamento abusivo",
        label: "Estacionamento abusivo",
        parking: true,
      },
      { id: "abandonado", topic: "veículos abandonados", label: "Veículo abandonado" },
      {
        id: "nacional",
        topic: "sinais nas estradas nacionais",
        label: "Sinalização numa estrada nacional fora da vila",
        external: "ip",
      },
    ],
  },
  {
    id: "agua-saneamento",
    label: "Água e saneamento",
    children: [
      {
        id: "rotura",
        topic: "roturas de água",
        label: "Rotura ou fuga de água na rua",
        external: "aaa",
      },
      {
        id: "esgoto",
        topic: "esgotos",
        label: "Esgoto entupido ou a transbordar",
        external: "aaa",
      },
      {
        id: "sarjeta",
        topic: "sarjetas e água da chuva",
        label: "Sarjeta entupida ou água da chuva sem escoar",
      },
    ],
  },
  {
    id: "espacos-verdes",
    label: "Jardins e árvores",
    children: [
      { id: "jardim", topic: "jardins", label: "Jardim ou canteiro por tratar" },
      { id: "arvore", topic: "árvores", label: "Árvore caída, em risco ou a precisar de poda" },
      { id: "rega", topic: "rega", label: "Rega estragada ou a desperdiçar água" },
    ],
  },
  {
    id: "natureza",
    label: "Natureza e floresta",
    children: [
      {
        id: "parque",
        topic: "Parque Natural da Serra de São Mamede",
        label: "Trilho, espécie ou habitat do Parque Natural",
      },
      {
        id: "mato",
        topic: "terrenos com mato e risco de incêndio",
        label: "Terreno com mato e risco de incêndio",
        sepna: true,
      },
      {
        id: "poluicao",
        topic: "crimes contra a natureza",
        label: "Poluição ou outro crime contra a natureza",
        sepna: true,
      },
      {
        id: "ribeira",
        topic: "ribeiras, albufeiras e margens",
        label: "Ribeira, albufeira ou margem",
      },
    ],
  },
  {
    id: "animais",
    label: "Animais",
    children: [
      { id: "errante", topic: "animais abandonados", label: "Animal perdido ou abandonado" },
      { id: "maltratado", topic: "animais maltratados", label: "Animal maltratado", sepna: true },
      {
        id: "selvagem",
        topic: "animais selvagens feridos",
        label: "Animal selvagem ferido",
        sepna: true,
      },
      { id: "morto", topic: "animais mortos na via pública", label: "Animal morto na via pública" },
    ],
  },
  {
    id: "equipamentos",
    label: "Equipamentos públicos",
    children: [
      { id: "fonte", topic: "fontes e lavadouros", label: "Fonte, chafariz ou lavadouro" },
      { id: "parque-infantil", topic: "parques infantis", label: "Parque infantil" },
      { id: "desporto", topic: "equipamentos desportivos", label: "Equipamento desportivo" },
      { id: "sanitarios", topic: "casas de banho públicas", label: "Casas de banho públicas" },
      { id: "abrigo", topic: "paragens", label: "Paragem ou abrigo de passageiros" },
      { id: "mobiliario", topic: "bancos e papeleiras", label: "Banco, papeleira ou vedação" },
      { id: "cemiterio", topic: "cemitério", label: "Cemitério" },
    ],
  },
  {
    id: "patrimonio",
    label: "Património e edifícios",
    children: [
      {
        id: "classificado",
        topic: "património classificado",
        label: "Monumento ou edifício classificado",
        external: "ccdr",
      },
      { id: "ruina", topic: "edifícios em ruína", label: "Edifício em ruína ou em perigo de cair" },
    ],
  },
  { id: "outro", topic: "tudo o que não cabe nas outras categorias", label: "Outro" },
] as const satisfies readonly Node[];

export type CategoryNode = {
  /** Caminho completo. */
  id: string;
  label: string;
  topic: string;
  children: CategoryNode[];
  external: ExternalId | undefined;
  warning: string | undefined;
  sepna: boolean;
  parking: boolean;
};

const byId = new Map<string, CategoryNode>();

function build(node: Node, parent: string): CategoryNode {
  const id = parent ? `${parent}/${node.id}` : node.id;
  const built: CategoryNode = {
    id,
    label: node.label,
    topic: node.topic ?? node.label.toLowerCase(),
    children: (node.children ?? []).map((child) => build(child, id)),
    external: node.external,
    warning: node.warning,
    sepna: node.sepna ?? false,
    parking: node.parking ?? false,
  };
  byId.set(id, built);
  return built;
}

/** Primeiro nível da lista. */
export const CATEGORIES: CategoryNode[] = TREE.map((node) => build(node, ""));

/** Opções finais: só estas podem ser enviadas. */
export const CATEGORY_IDS = Array.from(byId.values())
  .filter((node) => node.children.length === 0)
  .map((node) => node.id);

const finalIds = new Set(CATEGORY_IDS);

export function isCategoryId(value: unknown): value is string {
  return typeof value === "string" && finalIds.has(value);
}

/** As que a êvi envia por email: só estas são competência de uma entidade da gestão. */
export const EMAIL_CATEGORY_IDS = CATEGORY_IDS.filter((id) => !byId.get(id)!.external);

export const findCategory = (id: string | null | undefined) => byId.get(id ?? "");

export const topCategory = (id: string) => id.split("/")[0]!;

/** Entidade para onde a pessoa é encaminhada, se a categoria não seguir por email. */
export function externalFor(id: string | null | undefined) {
  const external = findCategory(id)?.external;
  return external ? EXTERNAL[external] : undefined;
}

/** Categoria e opção final. Nunca falha: um valor desconhecido aparece como "Outro". */
export function categoryName(id: string | null | undefined): string {
  const node = findCategory(id);
  if (!node) return "Outro";
  const top = byId.get(topCategory(node.id))!;
  return top === node ? node.label : `${top.label}: ${node.label}`;
}

/**
 * Resume uma lista de opções finais: se uma categoria inteira estiver incluída,
 * aparece uma vez só ("equipamentos públicos") em vez de todas as suas opções.
 */
export function summarizeTopics(ids: string[]): string[] {
  const visit = (node: CategoryNode): { topics: string[]; whole: boolean } => {
    if (node.children.length === 0) {
      return ids.includes(node.id)
        ? { topics: [node.topic], whole: true }
        : { topics: [], whole: false };
    }
    const parts = node.children.map(visit);
    return parts.every((part) => part.whole)
      ? { topics: [node.topic], whole: true }
      : { topics: parts.flatMap((part) => part.topics), whole: false };
  };
  return CATEGORIES.flatMap((node) => visit(node).topics);
}
