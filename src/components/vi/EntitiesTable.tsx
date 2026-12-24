import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { CATEGORY_IDS, findCategory, summarizeTopics } from "@/lib/categories";
import { listPublicEntities } from "@/lib/entities.functions";
import { EXTERNAL, type ExternalId } from "@/lib/external";

const sentence = (parts: string[]) => {
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const topics = (ids: string[]) => sentence(summarizeTopics(ids));

/** "Junta de X, Junta de Y" passa a "Juntas de Freguesia de X e Y". */
function joinNames(names: string[]) {
  const prefix = "Junta de Freguesia de ";
  const same = names.length > 1 && names.every((name) => name.startsWith(prefix));
  const list = same ? names.map((name) => name.slice(prefix.length)) : names;
  const joined = [list.slice(0, -1).join(", "), list.at(-1)].filter(Boolean).join(" e ");
  return same ? `Juntas de Freguesia de ${joined}` : joined;
}

/** Quem trata de quê, e como lá chega a participação. */
export function EntitiesTable() {
  const load = useServerFn(listPublicEntities);
  const { data } = useQuery({
    queryKey: ["entidades-publicas"],
    queryFn: () => load(),
    staleTime: 5 * 60_000,
  });
  const direct = (data ?? []).filter((entity) => !entity.copyOnly);
  const copies = (data ?? []).filter((entity) => entity.copyOnly);
  const externals = (Object.keys(EXTERNAL) as ExternalId[]).map((id) => ({
    name: id === "estacionamento" ? "GNR (estacionamento)" : EXTERNAL[id].name,
    text: topics(CATEGORY_IDS.filter((category) => findCategory(category)?.external === id)),
  }));

  return (
    <table className="mt-5 w-full border-collapse text-left text-base">
      <thead>
        <tr className="border-b-2 border-primary text-sm">
          <th scope="col" className="w-2/5 py-2 pr-4 font-bold">
            Entidade
          </th>
          <th scope="col" className="py-2 font-bold">
            O que trata
          </th>
        </tr>
      </thead>
      {direct.length > 0 ? (
        <Group title="A êvi envia a participação por email">
          {direct.map((entity) => (
            <Row key={entity.name} name={entity.name} text={topics(entity.categories)} />
          ))}
        </Group>
      ) : null}
      {copies.length > 0 ? (
        <Group title="Recebem cópia, para conhecimento">
          <Row
            name={joinNames(copies.map((entity) => entity.name))}
            text="O que é enviado na sua freguesia, sem fotografias nem contactos"
          />
        </Group>
      ) : null}
      <Group title="Contacto directo: a êvi indica-lhe como e pode registar no mapa">
        {externals.map((entity) => (
          <Row key={entity.name} {...entity} />
        ))}
      </Group>
    </table>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <tbody>
      <tr>
        <th scope="rowgroup" colSpan={2} className="pb-1 pt-6 text-sm font-bold text-primary">
          {title}
        </th>
      </tr>
      {children}
    </tbody>
  );
}

function Row({ name, text }: { name: string; text: string }) {
  return (
    <tr className="border-b border-border align-top">
      <th scope="row" className="py-3 pr-4 font-bold leading-snug">
        {name}
      </th>
      <td className="py-3 text-sm leading-relaxed">{text}</td>
    </tr>
  );
}
