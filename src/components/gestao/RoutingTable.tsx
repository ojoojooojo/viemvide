import {
  CATEGORIES,
  CATEGORY_IDS,
  EMAIL_CATEGORY_IDS,
  categoryName,
  externalFor,
  findCategory,
} from "@/lib/categories";
import { chooseRecipients, type Competences } from "@/lib/routing";

const names = (entities: Competences[]) =>
  entities.length > 0 ? entities.map((entity) => entity.name).join(" e ") : "ninguém";

/** Encurta os nomes compridos para caberem na tabela. */
const short = (name: string) =>
  name
    .replace("Câmara Municipal de Castelo de Vide", "Câmara")
    .replace("Junta de Freguesia", "Junta");

export function RoutingTable({
  entities,
  parishes,
}: {
  entities: Competences[];
  parishes: string[];
}) {
  return (
    <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-labelledby="quem-recebe">
      <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b-2 border-primary">
            <th scope="col" className="py-3 pr-4 font-bold">
              Categoria
            </th>
            {parishes.map((parish) => (
              <th key={parish} scope="col" className="py-3 pr-4 font-bold">
                {parish}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CATEGORIES.flatMap((group) => [
            <tr key={group.id}>
              <th
                scope="rowgroup"
                colSpan={parishes.length + 1}
                className="pb-1 pt-6 font-display text-base font-extrabold"
              >
                {group.label}
              </th>
            </tr>,
            ...CATEGORY_IDS.filter((id) => id === group.id || id.startsWith(`${group.id}/`)).map(
              (category) => (
                <tr key={`${category}:linha`} className="border-b border-border align-top">
                  <th scope="row" className="py-3 pr-4 font-semibold">
                    {category === group.id
                      ? "O que não cabe nas outras"
                      : findCategory(category)?.label}
                  </th>
                  {externalFor(category) ? (
                    <td colSpan={parishes.length} className="py-3 pr-4 text-muted-foreground">
                      {externalFor(category)?.name}, sem email: a pessoa é encaminhada
                    </td>
                  ) : (
                    parishes.map((parish) => {
                      const recipients = chooseRecipients(entities, category, parish);
                      const byDefault = !recipients.some((entity) =>
                        entity.categories.includes(category),
                      );
                      return (
                        <td key={parish} className="py-3 pr-4">
                          {recipients.length === 0 ? (
                            <strong className="text-destructive">Ninguém</strong>
                          ) : (
                            recipients.map((entity) => (
                              <span key={entity.id} className="block">
                                {short(entity.name)}
                              </span>
                            ))
                          )}
                          {recipients.length > 1 ? (
                            <span className="mt-1 inline-block rounded-md bg-flag px-2 py-0.5 text-xs font-bold text-flag-foreground">
                              Recebem {recipients.length}
                            </span>
                          ) : byDefault && recipients.length > 0 ? (
                            <span className="text-xs text-muted-foreground">
                              por falta de outra
                            </span>
                          ) : null}
                        </td>
                      );
                    })
                  )}
                </tr>
              ),
            ),
          ])}
        </tbody>
      </table>
    </div>
  );
}

/** Lista, em frases, o que muda em quem recebe. */
export function RoutingChanges({
  before,
  after,
  parishes,
}: {
  before: Competences[];
  after: Competences[];
  parishes: string[];
}) {
  const identity = (entities: Competences[]) =>
    entities
      .map((entity) => entity.id)
      .sort()
      .join();
  const groups = new Map<string, { where: string; change: string; categories: string[] }>();

  for (const category of EMAIL_CATEGORY_IDS) {
    const byChange = new Map<string, string[]>();
    for (const parish of parishes) {
      const old = chooseRecipients(before, category, parish);
      const next = chooseRecipients(after, category, parish);
      if (identity(old) === identity(next)) continue;
      const change = `${names(old)} → ${names(next)}`;
      byChange.set(change, [...(byChange.get(change) ?? []), parish]);
    }
    for (const [change, where] of byChange) {
      const place = where.length === parishes.length ? "Todo o concelho" : where.join(", ");
      const key = `${place}|${change}`;
      const group = groups.get(key) ?? { where: place, change, categories: [] };
      group.categories.push(categoryName(category));
      groups.set(key, group);
    }
  }

  if (groups.size === 0) {
    return <p className="text-sm font-semibold">Não muda quem recebe as participações.</p>;
  }
  return (
    <div className="text-sm">
      <p className="font-bold">O que muda em quem recebe</p>
      <ul className="mt-2 max-h-64 space-y-3 overflow-y-auto rounded-xl bg-secondary p-4">
        {Array.from(groups.values()).map((group) => (
          <li key={`${group.where}|${group.change}`}>
            <strong className="block">{group.change}</strong>
            {group.where}: {group.categories.join("; ")}
          </li>
        ))}
      </ul>
    </div>
  );
}
