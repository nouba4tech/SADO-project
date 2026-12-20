import type { CountryOptions } from "@/lib/countries";

export function CountrySelect({ countries, value, onChange, error }: { countries: CountryOptions; value: string; onChange: (code: string) => void; error?: string }) {
  const options = (list: CountryOptions["mobile"]) =>
    list.map((c) => (
      <option key={c.code} value={c.code}>
        {c.name}
      </option>
    ));
  return (
    <label className="label">
      <span>
        Pays<span className="text-flame"> *</span>
      </span>
      <select name="country" value={value} onChange={(e) => onChange(e.target.value)} autoComplete="country" className="field">
        <optgroup label="Mobile Money">{options(countries.mobile)}</optgroup>
        {countries.others.length > 0 && <optgroup label="Reste du monde">{options(countries.others)}</optgroup>}
      </select>
      {error && <span className="mt-1.5 block text-xs font-medium text-flame">{error}</span>}
    </label>
  );
}
