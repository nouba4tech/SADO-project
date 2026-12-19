"use client";

import { useActionState, useState } from "react";
import { Star } from "lucide-react";
import { FormError, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/forms";
import { saveReview } from "./actions";
import { textOn } from "@/lib/storefront";

type Props = { token: string; productId: string; color: string; review?: { rating: number; comment: string | null } };

export function ReviewForm({ token, productId, color, review }: Props) {
  const [state, action] = useActionState<FormState, FormData>(saveReview.bind(null, token, productId), {});
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? "");

  return (
    <form action={action} className="space-y-3 border-t border-slate-100 pt-5">
      <h2 className="text-sm font-bold">{review ? "Votre avis" : "Donnez votre avis"}</h2>
      <FormError message={state.error} />
      <fieldset className="flex gap-1">
        <legend className="sr-only">Note sur 5</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer rounded-md has-focus-visible:ring-4 has-focus-visible:ring-brand-100">
            <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={`${n} sur 5`} />
            <Star size={28} className={n <= rating ? "fill-sun text-sun" : "fill-slate-200 text-slate-200"} />
          </label>
        ))}
      </fieldset>
      {state.fieldErrors?.rating && <p className="text-xs font-medium text-flame">{state.fieldErrors.rating}</p>}
      <textarea
        name="comment"
        rows={3}
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        className="field resize-y"
        placeholder="Qu'avez-vous pensé de ce produit ? (facultatif)"
        aria-label="Votre commentaire"
      />
      <div className="flex items-center gap-4">
        <SubmitButton className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60" style={{ background: color, color: textOn(color) }}>
          {review ? "Modifier mon avis" : "Publier mon avis"}
        </SubmitButton>
        {state.success && <p className="text-sm font-semibold text-emerald-600">{state.success}</p>}
      </div>
    </form>
  );
}
