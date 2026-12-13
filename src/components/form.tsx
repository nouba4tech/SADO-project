"use client";

import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
};

export function Field({ label, name, error, hint, className = "", type, ...props }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  return (
    <label className={`label ${className}`}>
      {label}
      {props.required && <span className="text-flame"> *</span>}
      <span className="relative block">
        <input
          name={name}
          type={isPassword && visible ? "text" : type}
          aria-invalid={Boolean(error)}
          className={`field ${isPassword ? "pr-11" : ""} ${error ? "border-flame focus:border-flame focus:ring-flame-50" : ""}`}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="absolute right-3 top-1/2 mt-[3px] -translate-y-1/2 text-slate-400 hover:text-slate-600"
            aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </span>
      {error ? (
        <span className="mt-1.5 block text-xs font-medium text-flame">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-xs font-normal text-slate-500">{hint}</span>
      ) : null}
    </label>
  );
}

export function SubmitButton({
  children,
  className = "btn-primary w-full py-3",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className} style={style}>
      {pending && <Loader2 size={18} className="animate-spin" />}
      {children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-flame/20 bg-flame-50 px-4 py-3 text-sm font-medium text-flame">
      {message}
    </p>
  );
}
