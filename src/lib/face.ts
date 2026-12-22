import "server-only";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import type { Human as HumanType, FaceResult as HumanFace, Tensor } from "@vladmandic/human";

// Reconnaissance faciale sur le serveur, sans service extérieur ni réseau : bibliothèque
// libre Human (détection BlazeFace, maillage du visage, empreinte FaceRes),
// TensorFlow.js en WebAssembly, JPEG décodé en JS. Modèles lus sur le disque.
//
// Pour chaque photo : détection du visage, contrôle de qualité (taille, netteté, lumière),
// puis empreinte. Similarité des empreintes : 1 = même visage, sous 0,5 = personnes différentes.

export type FaceVerdict =
  | "MATCH"
  | "DOUBT"
  | "MISMATCH"
  | "NO_FACE_DOCUMENT"
  | "NO_FACE_SELFIE"
  | "NO_FACE_GESTURE"
  | "MULTIPLE_FACES"
  | "LOW_QUALITY"
  | "REUSED_PHOTO";

// score et gestureScore : similarité de 0 à 1 (selfie / pièce, selfie / geste).
export type FaceResult = { verdict: FaceVerdict; score: number | null; gestureScore: number | null; problem?: string };

// Seuils calibrés : validation sur une ressemblance nette, refus sous la zone de doute.
export const SAME = 0.7;
const GESTURE_SAME = 0.7;
export const DIFFERENT = 0.55;
// Selfie et photo du geste presque identiques : la même photo envoyée deux fois.
const REUSED = 0.985;

const MODELS = path.join(process.cwd(), "node_modules/@vladmandic/human/models");
const WASM = path.join(process.cwd(), "node_modules/@tensorflow/tfjs-backend-wasm/dist") + path.sep;

type Box = { x: number; y: number; width: number; height: number };
type Face = { embedding: number[]; box: Box; sharpness: number; light: number };
type Photo = { faces: Face[]; light: number; sharpness: number };

let ready: Promise<HumanType> | null = null;

// La version WebAssembly de Human lit ses modèles avec fetch : les adresses file://
// de son dossier de modèles sont servies depuis le disque.
function serveModelsFromDisk() {
  const original = globalThis.fetch;
  if ((original as { sado?: boolean }).sado) return;
  const local = async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith("file://")) {
      const file = path.join(MODELS, path.basename(new URL(url).pathname));
      return new Response(new Uint8Array(await readFile(file)), { headers: { "Content-Type": file.endsWith(".json") ? "application/json" : "application/octet-stream" } });
    }
    return original(input, init);
  };
  globalThis.fetch = Object.assign(local, { sado: true }) as typeof fetch;
}

function load() {
  ready ??= (async () => {
    serveModelsFromDisk();
    // Chargés ici aussi pour que Vercel embarque ces paquets (Human les demande à son tour).
    await Promise.all([import("@tensorflow/tfjs-core"), import("@tensorflow/tfjs-converter"), import("@tensorflow/tfjs-backend-wasm")]);
    // Chemin direct : le paquet n'expose pas sa version WebAssembly à Node.
    const require = createRequire(path.join(process.cwd(), "package.json"));
    const { Human } = require(path.join(process.cwd(), "node_modules/@vladmandic/human/dist/human.node-wasm.js")) as { Human: new (config: object) => HumanType };
    const human = new Human({
      backend: "wasm",
      wasmPath: WASM,
      modelBasePath: "file:///models/",
      debug: false,
      cacheSensitivity: 0,
      face: {
        enabled: true,
        detector: { rotation: true, return: false, maxDetected: 5, minConfidence: 0.3, iouThreshold: 0.2 },
        mesh: { enabled: true },
        iris: { enabled: false },
        description: { enabled: true },
        emotion: { enabled: false },
        antispoof: { enabled: false },
        liveness: { enabled: false },
      },
      body: { enabled: false },
      hand: { enabled: false },
      object: { enabled: false },
      gesture: { enabled: false },
      segmentation: { enabled: false },
      filter: { enabled: false },
    });
    await human.load();
    return human;
  })().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
}

// Netteté (variance du laplacien) et lumière moyenne d'une zone, sur une vignette 112 x 112 en gris.
function quality(human: HumanType, image: Tensor, box: Box) {
  const tf = human.tf;
  return tf.tidy(() => {
    const [h, w] = image.shape as number[];
    const x = Math.max(0, Math.floor(box.x)), y = Math.max(0, Math.floor(box.y));
    const width = Math.max(1, Math.min(w - x, Math.floor(box.width))), height = Math.max(1, Math.min(h - y, Math.floor(box.height)));
    const gray = tf.expandDims(tf.mean(tf.cast(tf.slice(image, [y, x, 0], [height, width, 3]), "float32"), 2), 2);
    const small = tf.image.resizeBilinear(gray as never, [112, 112]);
    const kernel = tf.tensor4d([0, 1, 0, 1, -4, 1, 0, 1, 0], [3, 3, 1, 1]);
    const edges = tf.conv2d(tf.expandDims(small, 0) as never, kernel, 1, "valid");
    const { variance } = tf.moments(edges);
    return { sharpness: (variance.dataSync() as Float32Array)[0], light: (tf.mean(small).dataSync() as Float32Array)[0] };
  });
}

async function detect(human: HumanType, image: Tensor): Promise<HumanFace[]> {
  const batch = human.tf.expandDims(image, 0);
  try {
    const result = await human.detect(batch as never);
    return result.face.filter((f) => f.embedding?.length);
  } finally {
    batch.dispose();
  }
}

// Visages d'une photo, du plus grand au plus petit, avec la qualité de l'ensemble.
// zoom : la photo d'une pièce est souvent petite ; si rien n'est trouvé, on cherche
// aussi dans des zones agrandies de l'image.
async function analyse(jpegBytes: Uint8Array, zoom = false): Promise<Photo> {
  const human = await load();
  const tf = human.tf;
  const { decode } = await import("jpeg-js");
  const raw = decode(jpegBytes, { useTArray: true, formatAsRGBA: false, maxMemoryUsageInMB: 256 });
  const scale = Math.min(1, 1280 / Math.max(raw.width, raw.height));
  const image = tf.tidy(() => {
    const full = tf.tensor3d(raw.data, [raw.height, raw.width, 3], "int32");
    return scale < 1 ? tf.cast(tf.image.resizeBilinear(full, [Math.round(raw.height * scale), Math.round(raw.width * scale)]), "int32") : full;
  });
  const [height, width] = image.shape as number[];
  try {
    const toFace = (f: HumanFace, dx = 0, dy = 0, source: Tensor = image): Face => {
      const [x, y, w, h] = f.box;
      return { embedding: f.embedding!, box: { x: x + dx, y: y + dy, width: w, height: h }, ...quality(human, source, { x, y, width: w, height: h }) };
    };
    let faces = (await detect(human, image)).map((f) => toFace(f));
    if (faces.length === 0 && zoom) {
      // 3 x 3 zones qui se chevauchent, chacune moitié de l'image : un petit visage y devient grand.
      search: for (const fy of [0, 0.25, 0.5]) {
        for (const fx of [0, 0.25, 0.5]) {
          const x = Math.floor(width * fx), y = Math.floor(height * fy);
          const part = tf.slice(image, [y, x, 0], [Math.floor(height / 2), Math.floor(width / 2), 3]);
          try {
            const found = await detect(human, part);
            if (found.length) {
              faces = found.map((f) => toFace(f, x, y, part));
              break search;
            }
          } finally {
            part.dispose();
          }
        }
      }
    }
    faces.sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);
    return { faces, ...quality(human, image, { x: 0, y: 0, width, height }) };
  } finally {
    image.dispose();
  }
}

async function similarity(a: number[], b: number[]) {
  const human = await load();
  return human.match.similarity(a, b);
}

const round = (n: number | null) => (n === null ? null : Math.round(n * 1000) / 1000);

// Raison d'un selfie inutilisable, en clair pour le vendeur.
function qualityProblem(face: Face, label: string, minSize: number) {
  const Label = label[0].toUpperCase() + label.slice(1);
  if (Math.min(face.box.width, face.box.height) < minSize) return `Votre visage est trop petit sur ${label} : rapprochez-vous de l'appareil.`;
  if (face.light < 45) return `${Label} est trop sombre : mettez-vous face à une fenêtre ou à une lampe.`;
  if (face.light > 225) return `${Label} est trop clair : évitez le soleil ou le flash en face.`;
  if (face.sharpness < 120) return `${Label} est flou : tenez l'appareil immobile.`;
  return null;
}

// Aucun visage trouvé : la cause la plus probable, d'après la photo entière.
function noFace(photo: Photo, what: string, advice: string) {
  const e = what.startsWith("La ") ? "e" : "";
  if (photo.light < 45) return `${what} est trop sombre : mettez-vous face à une fenêtre ou à une lampe.`;
  if (photo.light > 225) return `${what} est trop clair${e} : évitez le soleil ou le flash en face.`;
  if (photo.sharpness < 300) return `${what} est flou${e} : tenez l'appareil immobile.`;
  return advice;
}

// Le visage du selfie doit être celui de la pièce, et celui de la photo avec le geste
// le même que celui du selfie (une vraie personne, pas une photo volée).
export async function compareFaces(document: Uint8Array, selfie: Uint8Array, gesture: Uint8Array): Promise<FaceResult> {
  const empty = { score: null, gestureScore: null };
  const doc = await analyse(document, true);
  if (doc.faces.length === 0) {
    return { verdict: "NO_FACE_DOCUMENT", ...empty, problem: noFace(doc, "La photo de la pièce", "Le visage n'est pas visible sur la photo de la pièce : photographiez-la à plat, nette, sans reflet, en entier.") };
  }

  const shot = await analyse(selfie);
  if (shot.faces.length === 0) {
    return { verdict: "NO_FACE_SELFIE", ...empty, problem: noFace(shot, "Le selfie", "Votre visage n'est pas visible sur le selfie : regardez l'appareil, visage dégagé, bien éclairé.") };
  }
  const [me, second] = shot.faces;
  if (second && second.box.width * second.box.height > 0.35 * me.box.width * me.box.height) {
    return { verdict: "MULTIPLE_FACES", ...empty, problem: "Plusieurs personnes apparaissent sur le selfie : prenez-le seul." };
  }
  const selfieProblem = qualityProblem(me, "le selfie", 80);
  if (selfieProblem) return { verdict: "LOW_QUALITY", ...empty, problem: selfieProblem };

  const move = await analyse(gesture);
  if (move.faces.length === 0) {
    return { verdict: "NO_FACE_GESTURE", ...empty, problem: noFace(move, "La photo du geste", "Votre visage n'est pas visible sur la photo du geste : faites le geste en gardant le visage dans le cadre.") };
  }

  const score = Math.max(...(await Promise.all(doc.faces.map((d) => similarity(me.embedding, d.embedding)))));
  const gestureScore = await similarity(me.embedding, move.faces[0].embedding);
  const scores = { score: round(score), gestureScore: round(gestureScore) };
  if (gestureScore > REUSED) return { verdict: "REUSED_PHOTO", ...scores, problem: "La photo du geste est identique au selfie : prenez une nouvelle photo en faisant le geste demandé." };
  if (score < DIFFERENT || gestureScore < DIFFERENT) {
    return { verdict: "MISMATCH", ...scores, problem: score < DIFFERENT ? "Le visage du selfie ne correspond pas à la photo de la pièce." : "La personne de la photo du geste n'est pas celle du selfie." };
  }
  if (score >= SAME && gestureScore >= GESTURE_SAME) return { verdict: "MATCH", ...scores };
  return { verdict: "DOUBT", ...scores, problem: "La ressemblance entre votre selfie et la photo de la pièce n'est pas assez nette : reprenez un selfie de face, bien éclairé, sans lunettes ni casquette." };
}
