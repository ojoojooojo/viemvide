/** Prazo da política de privacidade: dados pessoais e ligação de acompanhamento. */
export const RETENTION_MONTHS = 12;

/** Data-limite: o que foi criado antes disto já passou o prazo. */
export function retentionLimit(now = new Date()): Date {
  const limit = new Date(now);
  limit.setMonth(limit.getMonth() - RETENTION_MONTHS);
  return limit;
}

export function isExpired(createdAt: string): boolean {
  return new Date(createdAt) < retentionLimit();
}
