export const SITE_URL = "https://castelodevide.org";

/** Endereço canónico: o site também responde no endereço da Lovable. */
export function canonical(path: string) {
  return { rel: "canonical", href: `${SITE_URL}${path}` };
}

/** Contacto público da êvi. */
export const CONTACT_EMAIL = "castelovidense@gmail.com";
