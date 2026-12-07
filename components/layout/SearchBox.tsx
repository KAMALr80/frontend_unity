"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImageOff, Loader2, Search } from "lucide-react";
import api from "@/lib/axios";
import { useSiteConfig } from "@/context/SiteConfigContext";
import { ProductImage } from "@/components/shared/ProductImage";
import { startNavigationProgress } from "@/lib/navigationProgress";
import { MAX_SUGGEST_LENGTH, SUGGEST_DEBOUNCE_MS, moveActive, narrowSuggestions, searchHref, suggestTerm, type Suggestion } from "@/lib/searchSuggest";

/**
 * Header search with product suggestions (client report #7). A combobox: typing two or more characters shows up
 * to 8 products (name, SKU or barcode match) after a short pause, plus "See all results", which opens the usual
 * /shop?search= list. Arrow keys move through the options, Enter opens the highlighted one (or searches), Escape
 * and a click elsewhere close the list. No prices are shown, for anyone.
 */
export function SearchBox({ className = "", idSuffix }: { className?: string; idSuffix: string }) {
  const router = useRouter();
  const { site } = useSiteConfig();
  const listId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const typed = suggestTerm(value);
  // The term asked for: follows the typed text after a pause in typing.
  const [term, setTerm] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(typed), typed ? SUGGEST_DEBOUNCE_MS : 0);
    return () => window.clearTimeout(timer);
  }, [typed]);

  const { data, isFetching, isError } = useQuery<Suggestion[]>({
    queryKey: ["suggest", term],
    // The signal cancels a request whose answer is no longer wanted; results are keyed by term, so a late
    // answer for older text is never shown for newer text.
    queryFn: ({ signal }) =>
      api.get<{ data: Suggestion[] }>("/products/suggest", { params: { q: term }, signal }).then((r) => r.data.data),
    enabled: term !== null,
    staleTime: 60_000,
    retry: false,
  });

  // The last answer received. While the answer for new text is on the way (typing pause or request), only those of
  // its suggestions that still match the new text are shown: typing on narrows the list at once, and a different
  // search shows "Searching…" instead of the previous search's products.
  const [last, setLast] = useState<Suggestion[]>([]);
  if (data && data !== last) setLast(data); // kept in step during render (React's pattern for derived state)
  const current = typed !== null && typed === term && data !== undefined;
  const waiting = typed !== null && (typed !== term || isFetching);
  const suggestions = typed === null ? [] : current ? data : narrowSuggestions(last, typed);
  const showList = open && typed !== null;
  // The suggestions, then "See all results".
  const optionCount = suggestions.length + 1;
  const optionId = (index: number) => `${listId}-option-${index}`;

  // A click anywhere else closes the list.
  useEffect(() => {
    if (!showList) return;
    const onPointerDown = (event: PointerEvent) => {
      if (wrapperRef.current && event.target instanceof Node && !wrapperRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [showList]);

  function go(href: string) {
    if (href !== window.location.pathname + window.location.search) startNavigationProgress();
    router.push(href);
    setValue("");
    setOpen(false);
    setActive(-1);
    inputRef.current?.blur();
  }

  function choose(index: number) {
    const suggestion = suggestions[index];
    if (suggestion) go(`/product/${suggestion.id}`);
    else if (typed) go(searchHref(typed));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (showList && active >= 0) return choose(active);
    const text = value.trim();
    if (text) go(searchHref(text));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (typed === null) return;
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActive((current) => moveActive(current, optionCount, event.key as "ArrowDown" | "ArrowUp"));
    } else if (event.key === "Escape" && showList) {
      // Closes the list; a second Escape clears the box as usual.
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  const status = !showList
    ? ""
    : waiting && suggestions.length === 0
      ? "Searching…"
      : isError
        ? "Suggestions are not available right now. Press Enter to search."
        : suggestions.length === 0
          ? `No products match “${typed}”.`
          : `${suggestions.length} suggestion${suggestions.length === 1 ? "" : "s"}. Use the arrow keys to choose.`;

  return (
    <div
      ref={wrapperRef}
      className={`relative ${className}`}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <form onSubmit={handleSubmit} role="search" className="flex w-full overflow-hidden border border-white/25 bg-white text-foreground focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/40">
        <label htmlFor={`site-search-${idSuffix}`} className="sr-only">Search products by name, SKU or barcode</label>
        <input
          ref={inputRef}
          id={`site-search-${idSuffix}`}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={MAX_SUGGEST_LENGTH}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={site.search_placeholder || "Search"}
          className="h-11 min-w-0 flex-1 bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground"
        />
        <button type="submit" aria-label="Search" className="grid w-12 place-items-center bg-gold text-white transition hover:brightness-110"><Search size={19} /></button>
      </form>

      <p className="sr-only" role="status" aria-live="polite">{status}</p>

      <div
        data-search-suggestions
        hidden={!showList}
        className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden border border-border bg-card text-card-foreground shadow-xl"
      >
        {(waiting && suggestions.length === 0) || isError || (!waiting && suggestions.length === 0) ? (
          <p className="flex items-center gap-2 px-4 py-3 text-[13px] text-muted-foreground" data-search-state={waiting && suggestions.length === 0 ? "loading" : isError ? "error" : "empty"}>
            {waiting && suggestions.length === 0 && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {status}
          </p>
        ) : null}
        <ul id={listId} role="listbox" aria-label="Product suggestions" aria-busy={waiting || undefined} className={`max-h-[min(65vh,30rem)] overflow-y-auto overscroll-contain ${waiting ? "opacity-70" : ""}`}>
          {suggestions.map((s, index) => (
            <li
              key={s.id}
              id={optionId(index)}
              role="option"
              aria-selected={active === index}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => setActive(index)}
              onClick={() => choose(index)}
              className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${active === index ? "bg-accent" : ""}`}
            >
              <span className="relative size-10 shrink-0 overflow-hidden border border-border bg-muted">
                {s.image ? (
                  <ProductImage src={s.image} variants={s.image_variants} alt="" sizes="40px" className="object-contain" />
                ) : (
                  <ImageOff size={16} className="absolute inset-0 m-auto text-muted-foreground" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-foreground">{s.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {[s.brand, s.sku ? `SKU ${s.sku}` : null].filter(Boolean).join(" · ")}
                </span>
              </span>
            </li>
          ))}
          <li
            id={optionId(suggestions.length)}
            role="option"
            aria-selected={active === suggestions.length}
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => setActive(suggestions.length)}
            onClick={() => choose(suggestions.length)}
            className={`flex cursor-pointer items-center gap-2 border-t border-border px-4 py-2.5 text-[12.5px] font-medium text-primary ${active === suggestions.length ? "bg-accent" : ""}`}
          >
            <Search size={14} aria-hidden="true" />
            <span className="truncate">See all results for “{typed}”</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
