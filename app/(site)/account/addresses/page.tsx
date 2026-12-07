"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useRequireAuth } from "@/components/auth/withAuth";
import {
  useAddresses,
  useCreateAddress,
  useUpdateAddress,
  useDeleteAddress,
  type Address,
} from "@/hooks/useAddresses";
import { PageHeader } from "@/components/shared/PageHeader";
import { useToast } from "@/components/shared/Toast";
import { AddressFields } from "@/components/address/AddressFields";
import { useAddressForm } from "@/components/address/useAddressForm";
import { countryLabel } from "@/lib/addressForm";
import { apiErrorMessage } from "@/lib/apiError";

/**
 * Add / edit form shown in place on the page (not a dialog, so there is nothing behind it to trap focus away
 * from). Focus moves to the first field when it opens and Escape cancels; the page returns focus to the button
 * that opened it (client report #31). Country / state lists and field errors are shared with checkout (#32, #33).
 */
function AddressForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial: Address | null;
  onSaved: (address: Address) => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const toast = useToast();
  const { form, errors, general, formRef, setField, setCountry, setDefault, validate, showSaveError } = useAddressForm(initial);
  const createAddress = useCreateAddress();
  const updateAddress = useUpdateAddress();
  const saving = createAddress.isPending || updateAddress.isPending;

  // Focus the first field once, when the form appears.
  const attach = useCallback(
    (node: HTMLFormElement | null) => {
      formRef.current = node;
      node?.querySelector<HTMLElement>("[data-field]")?.focus();
    },
    [formRef]
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving || !validate()) return;
    try {
      const saved = initial
        ? await updateAddress.mutateAsync({ id: initial.id, data: form })
        : await createAddress.mutateAsync(form);
      toast.success(initial ? "Address updated." : "Address added.");
      onSaved(saved);
    } catch (error) {
      showSaveError(error);
    }
  }

  return (
    <form
      ref={attach}
      onSubmit={handleSubmit}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !saving) {
          e.preventDefault();
          onCancel();
        }
      }}
      noValidate
      aria-labelledby={titleId}
      data-address-form
      className="space-y-4 rounded-lg border border-border bg-muted/50 p-4 sm:p-5"
    >
      <div>
        <h2 id={titleId} className="text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground">
          {initial ? "Edit address" : "New address"}
        </h2>
        <p className="mt-1 text-[12px] text-muted-foreground">
          Fields marked <span className="text-destructive" aria-hidden="true">*</span>
          <span className="sr-only">with an asterisk</span> are required.
        </p>
      </div>

      <AddressFields form={form} errors={errors} onChange={setField} onCountryChange={setCountry} />

      <label className="flex min-h-10 cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          checked={!!form.is_default}
          onChange={(e) => setDefault(e.target.checked)}
          className="size-4 accent-primary"
        />
        <span className="text-[12px] tracking-[0.04em] text-foreground">Set as default address</span>
      </label>

      {general && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] leading-snug text-destructive">
          {general}
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="min-h-10 cursor-pointer rounded-md bg-primary px-5 py-2 text-[12px] font-medium uppercase tracking-[0.04em] text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {saving ? "Saving…" : initial ? "Update address" : "Save address"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="min-h-10 cursor-pointer rounded-md border border-input bg-background px-5 py-2 text-[12px] font-medium uppercase tracking-[0.04em] text-foreground shadow-xs transition-colors hover:bg-muted disabled:opacity-60"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function AddressCard({
  address,
  onEdit,
  onDelete,
  onSetDefault,
  deleting,
  settingDefault,
}: {
  address: Address;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault: () => void;
  deleting: boolean;
  settingDefault: boolean;
}) {
  return (
    <div data-address-card={address.id} className={`relative rounded-lg border bg-card p-4 shadow-xs ${address.is_default ? "border-primary" : "border-border"}`}>
      {address.is_default && (
        <span className="absolute top-3 right-3 text-[9px] tracking-[0.08em] uppercase bg-primary text-primary-foreground px-2 py-0.5 rounded-md">
          Default
        </span>
      )}
      {address.label && (
        <p className="text-[10px] tracking-[0.06em] uppercase text-muted-foreground mb-1">{address.label}</p>
      )}
      <p className="text-[13px] text-foreground font-medium">
        {address.first_name} {address.last_name}
      </p>
      {address.company && (
        <p className="text-[12px] text-muted-foreground">{address.company}</p>
      )}
      <p className="text-[12px] text-muted-foreground mt-1">
        {address.address_1}
        {address.address_2 ? `, ${address.address_2}` : ""}
      </p>
      <p className="text-[12px] text-muted-foreground">
        {address.city}{address.state ? `, ${address.state}` : ""} {address.postcode}
      </p>
      <p className="text-[12px] text-muted-foreground">{countryLabel(address.country)}</p>
      {address.phone && (
        <p className="text-[12px] text-muted-foreground mt-0.5">{address.phone}</p>
      )}

      <div className="flex items-center gap-4 mt-3">
        <button
          type="button"
          onClick={onEdit}
          data-address-edit={address.id}
          className="inline-flex min-h-10 items-center lg:min-h-0 text-[11px] tracking-[0.04em] text-primary hover:text-primary/80 transition-colors cursor-pointer bg-transparent border-none p-0"
        >
          Edit
        </button>
        {!address.is_default && (
          <button
            type="button"
            onClick={onSetDefault}
            disabled={settingDefault}
            className="inline-flex min-h-10 items-center lg:min-h-0 text-[11px] tracking-[0.04em] text-muted-foreground hover:text-foreground transition-colors cursor-pointer bg-transparent border-none p-0 disabled:opacity-60"
          >
            {settingDefault ? "Saving…" : "Set as default"}
          </button>
        )}
        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          className="inline-flex min-h-10 items-center lg:min-h-0 text-[11px] tracking-[0.04em] text-destructive hover:text-destructive/80 transition-colors cursor-pointer bg-transparent border-none p-0 disabled:opacity-60"
        >
          {deleting ? "Deleting…" : "Delete"}
        </button>
      </div>
    </div>
  );
}

export default function AddressesPage() {
  const { isLoading: authLoading } = useRequireAuth();
  const { data: addresses, isLoading } = useAddresses();
  const updateAddress = useUpdateAddress();
  const deleteAddress = useDeleteAddress();
  const toast = useToast();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [defaultingId, setDefaultingId] = useState<number | null>(null);

  // A control to focus once React has rendered it: the button that opened a form comes back when the form closes.
  // Done after the commit, not in a timer, because a save finishes outside an event and React may render later.
  const pendingFocus = useRef<string | null>(null);
  const focusLater = (selector: string) => {
    pendingFocus.current = selector;
  };
  useEffect(() => {
    const selector = pendingFocus.current;
    if (!selector) return;
    const target = document.querySelector<HTMLElement>(selector);
    if (target) {
      pendingFocus.current = null;
      target.focus();
    }
  });

  if (authLoading || isLoading) {
    return (
      <div className="bg-background min-h-screen pb-28 md:pb-20">
        <PageHeader crumbs={[{ label: "Account", href: "/account/profile" }, { label: "Addresses" }]} title="Manage Addresses" />
        <div className="px-4 md:px-8 py-8 max-w-2xl mx-auto space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-36 bg-muted rounded-md animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  function closeNew() {
    setShowForm(false);
    focusLater("[data-address-add]");
  }

  function closeEdit(id: number) {
    setEditingId(null);
    focusLater(`[data-address-edit="${id}"]`);
  }

  async function handleDelete(id: number) {
    setDeletingId(id);
    try {
      await deleteAddress.mutateAsync(id);
      toast.success("Address deleted.");
      focusLater("[data-address-add]");
    } catch (error) {
      toast.error(apiErrorMessage(error, "The address could not be deleted. Please try again."));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSetDefault(id: number) {
    setDefaultingId(id);
    try {
      await updateAddress.mutateAsync({ id, data: { is_default: true } });
      toast.success("Default address updated.");
    } catch (error) {
      toast.error(apiErrorMessage(error, "The default address could not be changed. Please try again."));
    } finally {
      setDefaultingId(null);
    }
  }

  const list = addresses ?? [];

  return (
    <div className="bg-background min-h-screen pb-28 md:pb-20">
      <PageHeader crumbs={[{ label: "Account", href: "/account/profile" }, { label: "Addresses" }]} title="Manage Addresses" />
      <div className="px-4 md:px-8 py-8 max-w-2xl mx-auto">
        {list.length === 0 && !showForm && (
          <p className="text-[12px] text-muted-foreground mb-6">No addresses saved yet.</p>
        )}

        <div className="space-y-4 mb-6">
          {list.map((addr) =>
            editingId === addr.id ? (
              <AddressForm
                key={addr.id}
                initial={addr}
                onSaved={() => closeEdit(addr.id)}
                onCancel={() => closeEdit(addr.id)}
              />
            ) : (
              <AddressCard
                key={addr.id}
                address={addr}
                onEdit={() => {
                  setShowForm(false);
                  setEditingId(addr.id);
                }}
                onDelete={() => void handleDelete(addr.id)}
                onSetDefault={() => void handleSetDefault(addr.id)}
                deleting={deletingId === addr.id}
                settingDefault={defaultingId === addr.id}
              />
            )
          )}
        </div>

        {showForm ? (
          <AddressForm initial={null} onSaved={closeNew} onCancel={closeNew} />
        ) : (
          <button
            type="button"
            data-address-add
            onClick={() => {
              setEditingId(null);
              setShowForm(true);
            }}
            className="min-h-10 rounded-md border border-input bg-background px-5 py-2 text-[12px] font-medium tracking-[0.04em] uppercase text-foreground shadow-xs transition-colors hover:bg-muted cursor-pointer"
          >
            + Add Address
          </button>
        )}
      </div>
    </div>
  );
}
