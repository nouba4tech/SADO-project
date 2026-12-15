// Identité de l'entreprise, saisie dans /admin et affichée dans les pages légales.
export const LEGAL_FIELDS = [
  { id: "company", label: "Nom de l'entreprise", placeholder: "SADO SARL" },
  { id: "form", label: "Forme et capital", placeholder: "SARL au capital de ... FCFA" },
  { id: "rccm", label: "Numéro RCCM", placeholder: "" },
  { id: "nif", label: "NIF", placeholder: "" },
  { id: "address", label: "Adresse", placeholder: "Quartier, avenue, N'Djamena" },
  { id: "director", label: "Responsable de la publication", placeholder: "Prénom et nom" },
  { id: "email", label: "E-mail de contact", placeholder: "contact@..." },
  { id: "phone", label: "Téléphone", placeholder: "+235 ..." },
] as const;

export type LegalInfo = Record<(typeof LEGAL_FIELDS)[number]["id"], string>;
