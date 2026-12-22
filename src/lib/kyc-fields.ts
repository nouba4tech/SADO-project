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

// Verdict de la reconnaissance faciale automatique, pour l'équipe.
export const FACE_LABELS: Record<string, string> = {
  MATCH: "même personne",
  DOUBT: "ressemblance incertaine",
  MISMATCH: "visages différents",
  NO_FACE_DOCUMENT: "aucun visage trouvé sur la pièce",
  NO_FACE_SELFIE: "aucun visage trouvé sur le selfie",
  NO_FACE_GESTURE: "aucun visage trouvé sur la photo du geste",
  MULTIPLE_FACES: "plusieurs personnes sur le selfie",
  LOW_QUALITY: "photo de mauvaise qualité",
  REUSED_PHOTO: "même photo envoyée deux fois",
  ERROR: "analyse impossible",
};
