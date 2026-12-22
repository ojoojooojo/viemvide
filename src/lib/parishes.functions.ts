import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { parseInput } from "@/lib/validation";

const coordsSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export type ParishResult =
  | { status: "abrangida"; parish: string }
  | { status: "fora-de-ambito"; parish: string }
  | { status: "fora-do-concelho" };

/** A decisão é sempre feita no servidor — o cidadão nunca escolhe a freguesia. */
export const resolveParish = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => parseInput(coordsSchema, input))
  .handler(async ({ data }): Promise<ParishResult> => {
    const { createPublicClient } = await import("@/lib/public-client.server");
    const { resolveParishFromCoords } = await import("@/lib/parish.server");
    return resolveParishFromCoords(createPublicClient(), data.latitude, data.longitude);
  });
