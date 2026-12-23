import { summarizeTopics } from "@/lib/categories";
import { COPY } from "@/lib/routing";

/** Competências em poucas palavras, para a gestão. */
export function competenceText(ids: string[]): string {
  const parts = summarizeTopics(ids);
  if (ids.includes(COPY)) parts.push("cópia das participações enviadas, para conhecimento");
  return parts.join(", ");
}
