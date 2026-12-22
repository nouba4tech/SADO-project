"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, Check, IdCard, Loader2, RotateCcw } from "lucide-react";
import { Field, FormError } from "@/components/form";
import { KYC_DOCUMENTS, KYC_MAX_BYTES, kycDocument, type KycDocumentId } from "@/lib/kyc-fields";

type Shot = { blob: Blob; url: string };

// Réduit l'image et la convertit en JPEG (ce qui efface aussi la position GPS).
async function toJpeg(source: CanvasImageSource, width: number, height: number): Promise<Shot> {
  const scale = Math.min(1, 1600 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let light = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4 * 97) {
    light += 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
    count++;
  }
  if (light / count < 35) throw new Error("Photo trop sombre. Mettez-vous à la lumière.");

  for (const quality of [0.85, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= KYC_MAX_BYTES) return { blob, url: URL.createObjectURL(blob) };
  }
  throw new Error("Photo trop lourde.");
}

async function readPhoto(file: File): Promise<Shot> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("Image illisible. Choisissez une photo JPG ou PNG."));
      image.src = url;
    });
    if (Math.max(image.naturalWidth, image.naturalHeight) < 600) throw new Error("Photo trop petite ou floue. Reprenez-la de plus près.");
    return await toJpeg(image, image.naturalWidth, image.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function DocumentPhoto({ label, name, shot, onShot, onError }: { label: string; name: string; shot?: Shot; onShot: (shot: Shot) => void; onError: (message?: string) => void }) {
  return (
    <label className="relative grid h-40 cursor-pointer place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 text-slate-500 hover:border-brand hover:text-brand">
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        data-testid={`kyc-${name}`}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          try {
            onShot(await readPhoto(file));
            onError();
          } catch (error) {
            onError(error instanceof Error ? error.message : "Image illisible.");
          }
        }}
      />
      {shot ? (
        // eslint-disable-next-line @next/next/no-img-element -- aperçu local
        <img src={shot.url} alt={label} className="absolute inset-0 h-full w-full object-contain" />
      ) : (
        <span className="flex flex-col items-center gap-2 text-sm font-semibold">
          <IdCard size={26} /> {label}
        </span>
      )}
    </label>
  );
}

// Deux photos prises en direct avec la caméra : impossible de choisir un fichier.
function LiveSelfie({ gesture, shots, onShots }: { gesture: string; shots: Shot[]; onShots: (shots: Shot[]) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string>();
  const instructions = ["Regardez la caméra, visage dégagé", gesture];
  const done = shots.length === 2;

  useEffect(() => {
    if (!stream) return;
    if (video.current) video.current.srcObject = stream;
    return () => stream.getTracks().forEach((track) => track.stop());
  }, [stream]);

  const open = async () => {
    setError(undefined);
    onShots([]);
    if (!navigator.mediaDevices?.getUserMedia) return setError("Ce navigateur n'ouvre pas la caméra. Essayez avec Chrome, sur votre téléphone.");
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false }));
    } catch {
      setError("Caméra bloquée. Autorisez-la dans votre navigateur, puis réessayez.");
    }
  };

  const shoot = async () => {
    const element = video.current;
    if (!element?.videoWidth) return;
    try {
      const next = [...shots, await toJpeg(element, element.videoWidth, element.videoHeight)];
      setError(undefined);
      onShots(next);
      if (next.length === 2) setStream(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Photo impossible.");
    }
  };

  return (
    <div className="space-y-3">
      {stream && (
        <div className="overflow-hidden rounded-2xl bg-ink">
          <video ref={video} autoPlay playsInline muted className="mx-auto h-72 w-full -scale-x-100 object-contain" />
          <div className="flex flex-col items-center gap-3 p-4 text-center">
            <p className="font-bold text-white" role="status">
              {shots.length + 1}/2 · {instructions[shots.length]}
            </p>
            <button type="button" onClick={shoot} className="btn-primary">
              <Camera size={18} /> Prendre la photo
            </button>
          </div>
        </div>
      )}
      {done && (
        <div className="grid grid-cols-2 gap-3">
          {shots.map((shot) => (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu local
            <img key={shot.url} src={shot.url} alt="Votre selfie" className="h-40 w-full rounded-2xl bg-slate-100 object-contain" />
          ))}
        </div>
      )}
      {!stream && (
        <button type="button" onClick={open} className="btn-outline">
          {done ? <RotateCcw size={16} /> : <Camera size={16} />} {done ? "Recommencer" : "Ouvrir la caméra"}
        </button>
      )}
      <FormError message={error} />
    </div>
  );
}

export function KycForm({ gesture }: { gesture: string }) {
  const router = useRouter();
  const [type, setType] = useState<KycDocumentId>("NATIONAL_ID");
  const [photos, setPhotos] = useState<{ front?: Shot; back?: Shot }>({});
  const [selfies, setSelfies] = useState<Shot[]>([]);
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const needsBack = kycDocument(type)!.back;
  const ready = photos.front && (!needsBack || photos.back) && selfies.length === 2;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready) return setError("Il manque une photo.");
    const body = new FormData(event.currentTarget);
    body.set("front", photos.front!.blob, "front.jpg");
    if (needsBack) body.set("back", photos.back!.blob, "back.jpg");
    body.set("selfie", selfies[0].blob, "selfie.jpg");
    body.set("gesture", selfies[1].blob, "gesture.jpg");
    setPending(true);
    setError(undefined);
    setFields({});
    try {
      const response = await fetch("/api/kyc", { method: "POST", body });
      const result = (await response.json().catch(() => ({}))) as { error?: string; fieldErrors?: Record<string, string> };
      if (response.ok) return router.refresh();
      setFields(result.fieldErrors ?? {});
      setError(result.error ?? "Envoi impossible. Réessayez.");
    } catch {
      setError("Connexion interrompue. Réessayez.");
    }
    setPending(false);
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <fieldset>
        <legend className="label mb-2">1. Votre pièce d&apos;identité</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {KYC_DOCUMENTS.map((d) => (
            <label key={d.id} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold ${type === d.id ? "border-brand bg-brand-50 text-brand-800" : "border-slate-200"}`}>
              <input type="radio" name="document" value={d.id} checked={type === d.id} onChange={() => setType(d.id)} className="accent-brand" />
              {d.label}
            </label>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <DocumentPhoto label={needsBack ? "Photo du recto" : "Page avec votre photo"} name="front" shot={photos.front} onShot={(front) => setPhotos((p) => ({ ...p, front }))} onError={setError} />
          {needsBack && <DocumentPhoto label="Photo du verso" name="back" shot={photos.back} onShot={(back) => setPhotos((p) => ({ ...p, back }))} onError={setError} />}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom complet, comme sur la pièce" name="fullName" required maxLength={120} autoComplete="name" error={fields.fullName} />
        <Field label="Numéro de la pièce" name="number" required maxLength={40} autoComplete="off" error={fields.number} />
        <Field label="Date de naissance" name="birthDate" type="date" required error={fields.birthDate} />
        <Field label="Date d'expiration" name="expiresOn" type="date" required error={fields.expiresOn} />
        <Field label="Pays de la pièce" name="country" required maxLength={60} defaultValue="Tchad" error={fields.country} />
      </div>
      <div>
        <p className="label mb-1">2. Votre selfie en direct</p>
        <p className="mb-2 text-xs text-slate-500">Seul, de face, bien éclairé, sans lunettes ni casquette. La vérification est automatique : des photos nettes = une réponse en quelques secondes.</p>
        <LiveSelfie gesture={gesture} shots={selfies} onShots={setSelfies} />
      </div>
      <FormError message={error} />
      <p className="text-xs text-slate-500">Photos chiffrées, analysées automatiquement et vues seulement par l&apos;équipe SaDo en cas de besoin.</p>
      <button type="submit" disabled={pending || !ready} className="btn-primary w-full py-3 sm:w-auto">
        {pending ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />} Envoyer pour vérification
      </button>
    </form>
  );
}
