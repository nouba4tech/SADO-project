// Vérification d'identité : éléments communs au navigateur et au serveur.

export const KYC_DOCUMENTS = [
  { id: "NATIONAL_ID", label: "Carte d'identité (CNI)", back: true },
  { id: "PASSPORT", label: "Passeport", back: false },
  { id: "DRIVING_LICENCE", label: "Permis de conduire", back: true },
] as const;

export type KycDocumentId = (typeof KYC_DOCUMENTS)[number]["id"];
export const kycDocument = (id: string) => KYC_DOCUMENTS.find((d) => d.id === id);

export const KYC_GESTURES = [
  "Levez la main droite, paume ouverte",
  "Montrez deux doigts près du visage",
  "Tournez la tête vers la gauche",
  "Tournez la tête vers la droite",
  "Levez le pouce près du visage",
  "Posez une main sur votre tête",
] as const;

export const KYC_FILES = { front: "FRONT", back: "BACK", selfie: "SELFIE", gesture: "GESTURE" } as const;
export const KYC_MAX_BYTES = 1_000_000;
