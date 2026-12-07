import { useCallback, useRef, useState } from "react";
import type { Address, NewAddress } from "@/hooks/useAddresses";
import { saveErrors, savedValueWarnings, toFormValues, validateAddress, withCountry, type AddressFieldName, type FieldErrors } from "@/lib/addressForm";

const ORDER: AddressFieldName[] = ["first_name", "last_name", "label", "company", "address_1", "address_2", "country", "city", "state", "postcode", "phone"];

/**
 * Values, field errors and the general error of an address form (client reports #32, #33). Correcting a field
 * clears its error; a failed save keeps everything that was typed.
 */
export function useAddressForm(initial: Address | null | undefined, { phoneRequired = false } = {}) {
  const [form, setForm] = useState<NewAddress>(() => toFormValues(initial));
  const [errors, setErrors] = useState<FieldErrors>(() => savedValueWarnings(toFormValues(initial)));
  const [general, setGeneral] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const clear = (field: AddressFieldName) =>
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  const setField = useCallback((field: AddressFieldName, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    clear(field);
    setGeneral(null);
  }, []);

  const setCountry = useCallback((country: string) => {
    setForm((prev) => withCountry(prev, country));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.country;
      delete next.state; // the state list changed with the country
      return next;
    });
    setGeneral(null);
  }, []);

  const setDefault = useCallback((isDefault: boolean) => setForm((prev) => ({ ...prev, is_default: isDefault })), []);

  /** Moves keyboard focus to the first field with an error. */
  const focusFirstError = useCallback((found: FieldErrors) => {
    const first = ORDER.find((field) => found[field]);
    if (!first) return;
    window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus());
  }, []);

  /** Checks the form before sending; returns false (and shows the errors) when something must be fixed. */
  const validate = useCallback((): boolean => {
    const found = validateAddress(form, { phoneRequired });
    setErrors(found);
    setGeneral(null);
    focusFirstError(found);
    return Object.keys(found).length === 0;
  }, [focusFirstError, form, phoneRequired]);

  /** Shows a failed save: messages under the rejected fields, or one general message. */
  const showSaveError = useCallback((error: unknown) => {
    const { fields, general: message } = saveErrors(error);
    setErrors(fields);
    setGeneral(message);
    focusFirstError(fields);
  }, [focusFirstError]);

  return { form, errors, general, formRef, setField, setCountry, setDefault, validate, showSaveError };
}
