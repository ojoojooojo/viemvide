import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { parseInput } from "@/lib/validation";

/**
 * Limpezas internas. A página chama-as depois de mostrar o que a pessoa pediu,
 * sem esperar pela resposta. Só apagam o que já passou o prazo ou ficou órfão,
 * por isso não há risco em serem chamadas mais do que uma vez.
 */
export const runHousekeeping = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseInput(z.object({ files: z.boolean() }), input))
  .handler(async ({ data }) => {
    const { removeExpiredPersonalData } = await import("@/lib/retention.server");
    const { cleanDeletedOccurrences, cleanOldDrafts } = await import("@/lib/media.server");
    const tasks = [removeExpiredPersonalData];
    if (data.files) tasks.push(cleanOldDrafts, cleanDeletedOccurrences);
    for (const task of tasks) {
      try {
        await task();
      } catch (error) {
        console.error("Limpeza interna:", error);
      }
    }
    return { ok: true };
  });
