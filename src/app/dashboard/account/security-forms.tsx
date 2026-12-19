"use client";

import { useActionState, useState, useTransition } from "react";
import { Copy, Loader2, Mail, Smartphone } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { Field, FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { CodeField } from "../../(auth)/code-forms";
import {
  confirmEmailChange, deleteAccount, disableTwoFactor, enableTwoFactor, renewRecoveryCodes, requestEmailChange, startAppSetup, startEmailSetup,
  type RecoveryState, type TwoFactorSetup,
} from "./actions";

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-sun-50 px-4 py-3 text-sm font-medium text-amber-800">
        Notez ces codes de secours maintenant : ils ne seront plus affichés. Chacun sert une fois, si vous perdez votre téléphone ou l&apos;accès à vos e-mails.
      </p>
      <ul data-testid="recovery" className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-4 font-mono text-sm">
        {codes.map((code) => <li key={code}>{code}</li>)}
      </ul>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-outline" onClick={() => navigator.clipboard.writeText(codes.join("\n")).then(() => setCopied(true), () => undefined)}>
          <Copy size={16} /> {copied ? "Copiés" : "Copier"}
        </button>
        <button type="button" className="btn-primary" onClick={onDone}>Je les ai notés</button>
      </div>
    </div>
  );
}

function EnableForm({ method, onCodes }: { method: "APP" | "EMAIL"; onCodes: (codes: string[]) => void }) {
  const [state, action] = useActionState<RecoveryState, FormData>(async (previous, formData) => {
    const result = await enableTwoFactor(method, previous, formData);
    if (result.codes) onCodes(result.codes);
    return result;
  }, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError message={state.error} />
      <CodeField error={state.fieldErrors?.code} />
      <SubmitButton className="btn-primary">Activer</SubmitButton>
    </form>
  );
}

export function TwoFactorPanel({ method, remaining, emailAvailable }: { method: "APP" | "EMAIL" | null; remaining: number; emailAvailable: boolean }) {
  const [codes, setCodes] = useState<string[] | null>(null);
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [byEmail, setByEmail] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const showCodes = (list: string[]) => {
    setSetup(null);
    setByEmail(false);
    setCodes(list);
  };

  if (codes) return <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />;

  if (method) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          <strong className="text-emerald-700">Activée</strong> {method === "APP" ? "avec votre application d'authentification." : "par code envoyé à votre adresse e-mail."} Codes de secours restants : {remaining}.
        </p>
        <FormError message={error} />
        <div className="flex flex-wrap items-start gap-3">
          <button
            type="button"
            className="btn-outline"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const result = await renewRecoveryCodes();
                setError(result.error);
                if (result.codes) setCodes(result.codes);
              })
            }
          >
            Nouveaux codes de secours
          </button>
          <ActionButton action={disableTwoFactor} confirm="Désactiver la double authentification ? Votre compte sera moins bien protégé." className="btn-outline text-flame">
            Désactiver
          </ActionButton>
        </div>
      </div>
    );
  }

  if (setup?.qr) {
    return (
      <div className="space-y-4">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>Installez Google Authenticator, Microsoft Authenticator ou une application équivalente.</li>
          <li>Scannez ce QR code, ou recopiez la clé.</li>
          <li>Entrez le code à 6 chiffres affiché.</li>
        </ol>
        <svg viewBox={`0 0 ${setup.qr.size} ${setup.qr.size}`} className="h-48 w-48 bg-white" shapeRendering="crispEdges" role="img" aria-label="QR code à scanner">
          <path d={setup.qr.path} />
        </svg>
        <p className="text-sm text-slate-600">
          Clé : <code data-testid="secret" className="break-all font-mono font-semibold text-ink">{setup.secret!.match(/.{4}/g)!.join(" ")}</code>
        </p>
        <EnableForm method="APP" onCodes={showCodes} />
      </div>
    );
  }

  if (byEmail) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">Entrez le code envoyé à votre adresse e-mail.</p>
        <EnableForm method="EMAIL" onCodes={showCodes} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {emailAvailable
          ? "Un code vous est déjà envoyé par e-mail à chaque connexion. Allez plus loin : des codes de secours, un code aussi demandé avant les actions sensibles et, avec une application, une connexion sans attendre d'e-mail."
          : "À chaque connexion, un code s'ajoute à votre mot de passe. Même si quelqu'un le devine, il ne peut pas entrer."}
      </p>
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={pending}
          className="btn-primary"
          onClick={() =>
            start(async () => {
              const result = await startAppSetup();
              setError(result.error);
              if (!result.error) setSetup(result);
            })
          }
        >
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Smartphone size={16} />} Par application (conseillé)
        </button>
        {emailAvailable && (
          <button
            type="button"
            disabled={pending}
            className="btn-outline"
            onClick={() =>
              start(async () => {
                const result = await startEmailSetup();
                setError(result.error);
                if (!result.error) setByEmail(true);
              })
            }
          >
            <Mail size={16} /> Par e-mail
          </button>
        )}
      </div>
    </div>
  );
}

export function EmailChangeForm() {
  const [request, requestAction] = useActionState<FormState, FormData>(requestEmailChange, {});
  const [confirm, confirmAction] = useActionState<FormState, FormData>(confirmEmailChange, {});
  return (
    <div className="space-y-4">
      <form action={requestAction} className="space-y-4" noValidate>
        <FormError message={request.error} />
        <Field label="Nouvelle adresse" name="email" type="email" required autoComplete="email" defaultValue={request.values?.email} error={request.fieldErrors?.email} />
        <SubmitButton className="btn-outline">Recevoir un code</SubmitButton>
      </form>
      {request.success && !confirm.success && (
        <form action={confirmAction} className="space-y-4" noValidate>
          <p className="text-sm text-slate-600">Code envoyé à {request.values?.email}.</p>
          <FormError message={confirm.error} />
          <CodeField error={confirm.fieldErrors?.code} />
          <SubmitButton className="btn-primary">Changer mon adresse</SubmitButton>
        </form>
      )}
      {confirm.success && <p role="status" className="text-sm font-semibold text-emerald-600">{confirm.success}</p>}
    </div>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState<FormState, FormData>(deleteAccount, {});
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError message={state.error} />
      <Field label="Écrivez SUPPRIMER pour confirmer" name="confirm" required autoComplete="off" error={state.fieldErrors?.confirm} />
      <SubmitButton className="btn-outline text-flame">Supprimer définitivement mon compte</SubmitButton>
    </form>
  );
}
