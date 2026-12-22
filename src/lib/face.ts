import "server-only";
import path from "node:path";

// Reconnaissance faciale sur le serveur, sans service extérieur : bibliothèque libre
// face-api (modèles inclus dans le paquet), TensorFlow.js en WebAssembly, JPEG décodé en JS.
// Chaque visage devient une empreinte de 128 nombres ; deux empreintes proches
// (écart faible) appartiennent à la même personne.

export type FaceVerdict = "MATCH" | "DOUBT" | "MISMATCH" | "NO_FACE_DOCUMENT" | "NO_FACE_SELFIE";
export type FaceResult = { verdict: FaceVerdict; score: number | null; gestureScore: number | null };

// Seuils prudents : la validation automatique n'a lieu que sur une ressemblance nette.
const SAME = 0.5;
const GESTURE_SAME = 0.55;
const DIFFERENT = 0.65;

type FaceApi = typeof import("@vladmandic/face-api");
let ready: Promise<{ faceapi: FaceApi; tf: typeof import("@tensorflow/tfjs") }> | null = null;

function load() {
  ready ??= (async () => {
    const tf = await import("@tensorflow/tfjs");
    await import("@tensorflow/tfjs-backend-wasm");
    const faceapi = (await import("@vladmandic/face-api/dist/face-api.node-wasm.js")) as unknown as FaceApi;
    await tf.setBackend("wasm");
    await tf.ready();
    const models = path.join(process.cwd(), "node_modules/@vladmandic/face-api/model");
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromDisk(models),
      faceapi.nets.faceLandmark68Net.loadFromDisk(models),
      faceapi.nets.faceRecognitionNet.loadFromDisk(models),
    ]);
    return { faceapi, tf };
  })().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
}

// Empreintes des visages d'une photo, du plus grand au plus petit.
async function faces(jpegBytes: Uint8Array) {
  const { faceapi, tf } = await load();
  const { decode } = await import("jpeg-js");
  const image = decode(jpegBytes, { useTArray: true, formatAsRGBA: false, maxMemoryUsageInMB: 256 });
  const tensor = tf.tensor3d(image.data, [image.height, image.width, 3], "int32");
  try {
    const found = await faceapi
      .detectAllFaces(tensor as never, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5, maxResults: 5 }))
      .withFaceLandmarks()
      .withFaceDescriptors();
    return found
      .sort((a, b) => b.detection.box.area - a.detection.box.area)
      .map((f) => f.descriptor);
  } finally {
    tensor.dispose();
  }
}

function distance(a: Float32Array, b: Float32Array) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

const closest = (face: Float32Array, others: Float32Array[]) => (others.length ? Math.min(...others.map((o) => distance(face, o))) : null);
const round = (n: number | null) => (n === null ? null : Math.round(n * 1000) / 1000);

// Le visage du selfie doit être celui de la pièce, et celui de la photo avec le geste
// doit être le même que celui du selfie (une vraie personne, pas une photo volée).
export async function compareFaces(document: Uint8Array, selfie: Uint8Array, gesture: Uint8Array): Promise<FaceResult> {
  const [onDocument, onSelfie, onGesture] = [await faces(document), await faces(selfie), await faces(gesture)];
  if (onDocument.length === 0) return { verdict: "NO_FACE_DOCUMENT", score: null, gestureScore: null };
  if (onSelfie.length === 0) return { verdict: "NO_FACE_SELFIE", score: null, gestureScore: null };
  const me = onSelfie[0];
  const score = closest(me, onDocument)!;
  const gestureScore = closest(me, onGesture);
  const verdict: FaceVerdict =
    score <= SAME && gestureScore !== null && gestureScore <= GESTURE_SAME ? "MATCH" : score > DIFFERENT ? "MISMATCH" : "DOUBT";
  return { verdict, score: round(score), gestureScore: round(gestureScore) };
}
