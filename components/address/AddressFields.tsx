"use client";

import { useId, type ReactNode } from "react";
import type { NewAddress } from "@/hooks/useAddresses";
import type { AddressFieldName, FieldErrors } from "@/lib/addressForm";
import { countryOptions, isCountry, regionLabel, regionsFor } from "@/lib/regions";

const INPUT =
  "w-full min-h-10 rounded-md border bg-background px-3 py-2 text-[14px] text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:ring-3 transition-colors";
const OK = "border-input focus-visible:border-ring focus-visible:ring-ring/20";
const BAD = "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20";
const LABEL = "mb-1 block text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground";

interface FieldProps {
  name: AddressFieldName;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  idBase: string;
  children: (props: { id: string; className: string; "aria-invalid"?: true; "aria-describedby"?: string; "aria-required"?: true; "data-field": string }) => ReactNode;
}

function Field({ name, label, required, error, hint, idBase, children }: FieldProps) {
  const id = `${idBase}-${name}`;
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label} {required && <span className="text-destructive" aria-hidden="true">*</span>}
      </label>
      {children({
        id,
        className: `${INPUT} ${error ? BAD : OK}`,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
        "aria-required": required ? true : undefined,
        "data-field": name,
      })}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-[11.5px] leading-snug text-destructive">{error}</p>}
    </div>
  );
}

/**
 * The address fields used by the checkout dialog and the account page (client reports #32, #33). Country is a
 * list (ISO-2 values); for the US and Canada the state is a list of full names, elsewhere free text. Each field
 * shows its own error below it and is marked invalid for screen readers.
 */
export function AddressFields({
  form,
  errors,
  onChange,
  onCountryChange,
  phoneRequired = false,
}: {
  form: NewAddress;
  errors: FieldErrors;
  onChange: (field: AddressFieldName, value: string) => void;
  onCountryChange: (country: string) => void;
  phoneRequired?: boolean;
}) {
  const idBase = useId();
  const regions = regionsFor(form.country);
  const text = (name: AddressFieldName, label: string, opts: { required?: boolean; maxLength: number; type?: string; autoComplete?: string; placeholder?: string; hint?: string }) => (
    <Field name={name} label={label} required={opts.required} error={errors[name]} hint={opts.hint} idBase={idBase}>
      {(props) => (
        <input
          {...props}
          type={opts.type ?? "text"}
          value={String(form[name] ?? "")}
          onChange={(e) => onChange(name, e.target.value)}
          maxLength={opts.maxLength}
          autoComplete={opts.autoComplete}
          placeholder={opts.placeholder}
        />
      )}
    </Field>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {text("first_name", "First name", { required: true, maxLength: 100, autoComplete: "given-name" })}
        {text("last_name", "Last name", { required: true, maxLength: 100, autoComplete: "family-name" })}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {text("label", "Label (e.g. Home, Office)", { maxLength: 50, placeholder: "Optional" })}
        {text("company", "Company", { maxLength: 255, autoComplete: "organization", placeholder: "Optional" })}
      </div>
      {text("address_1", "Address line 1", { required: true, maxLength: 255, autoComplete: "address-line1" })}
      {text("address_2", "Address line 2", { maxLength: 255, autoComplete: "address-line2", placeholder: "Optional" })}

      <Field name="country" label="Country" required error={errors.country} idBase={idBase}>
        {(props) => (
          <select {...props} value={form.country} onChange={(e) => onCountryChange(e.target.value)} autoComplete="country">
            {/* A saved value that isn't a country stays visible until another is chosen. */}
            {!isCountry(form.country) && <option value={form.country}>{form.country ? `${form.country} (not recognised)` : "Choose a country"}</option>}
            {countryOptions().map((option) => (
              <option key={option.code} value={option.code}>
                {option.name}
              </option>
            ))}
          </select>
        )}
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {text("city", "City", { required: true, maxLength: 100, autoComplete: "address-level2" })}
        <Field name="state" label={regionLabel(form.country)} required={!!regions} error={errors.state} idBase={idBase}>
          {(props) =>
            regions ? (
              <select {...props} value={regions.some(([, name]) => name === form.state) ? form.state ?? "" : ""} onChange={(e) => onChange("state", e.target.value)} autoComplete="address-level1">
                <option value="">{form.country === "CA" ? "Choose a province" : "Choose a state"}</option>
                {regions.map(([code, name]) => (
                  <option key={code} value={name}>{name}</option>
                ))}
              </select>
            ) : (
              <input {...props} type="text" value={form.state ?? ""} onChange={(e) => onChange("state", e.target.value)} maxLength={100} autoComplete="address-level1" placeholder="Optional" />
            )
          }
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {text("postcode", form.country === "US" ? "ZIP code" : "Postcode", { required: true, maxLength: 20, autoComplete: "postal-code" })}
        {text("phone", "Phone", {
          required: phoneRequired,
          maxLength: 20,
          type: "tel",
          autoComplete: "tel",
          hint: phoneRequired ? undefined : "Needed to use this as a billing address.",
        })}
      </div>
    </div>
  );
}
