'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Input, Label, Spinner, TextField } from '@heroui/react';
import type { NormalizedSuggestion } from '@/lib/places/types';

const DEBOUNCE_MS = 300;
const MIN_INPUT = 3;

export interface PlaceAutocompleteProps {
  label: string;
  placeholder?: string;
  emptyHint: string;
  noResultsHint: string;
  onSelect: (suggestion: NormalizedSuggestion) => void;
  onError: (i18nKey: string) => void;
  // Same session token must flow into details + onboarding/complete to land
  // the autocomplete-then-details billing optimization.
  sessionToken: string;
  disabled?: boolean;
}

interface ApiResponse {
  suggestions?: NormalizedSuggestion[];
  code?: string;
  i18nKey?: string;
}

export function PlaceAutocomplete({
  label,
  placeholder,
  emptyHint,
  noResultsHint,
  onSelect,
  onError,
  sessionToken,
  disabled,
}: PlaceAutocompleteProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<NormalizedSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const listboxId = useId();

  const trimmedQuery = useMemo(() => query.trim(), [query]);

  useEffect(() => {
    if (trimmedQuery.length < MIN_INPUT) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/places/autocomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ input: trimmedQuery, session_token: sessionToken }),
          signal: controller.signal,
        });
        const data = (await res.json()) as ApiResponse;
        if (!res.ok) {
          if (data.i18nKey) onError(data.i18nKey);
          setSuggestions([]);
          return;
        }
        setSuggestions(data.suggestions ?? []);
        setActiveIndex(0);
      } catch (err) {
        if ((err as { name?: string }).name === 'AbortError') return;
        onError('onboarding.places.errors.upstreamUnavailable');
        setSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, sessionToken, onError]);

  function handleKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = suggestions[activeIndex];
      if (picked) {
        onSelect(picked);
        setOpen(false);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  const showEmptyHint = open && trimmedQuery.length < MIN_INPUT;
  const showNoResults = open && trimmedQuery.length >= MIN_INPUT && !loading && suggestions.length === 0;
  const showList = open && suggestions.length > 0;

  return (
    <div className="relative">
      <TextField name="place-search" type="text">
        <Label>{label}</Label>
        <Input
          placeholder={placeholder}
          value={query}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            // Defer close so click on a suggestion can fire first.
            setTimeout(() => setOpen(false), 120);
          }}
          onKeyDown={handleKey}
          disabled={disabled}
          autoComplete="off"
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={showList}
        />
      </TextField>

      {loading ? (
        <div className="absolute right-3 top-9">
          <Spinner size="sm" />
        </div>
      ) : null}

      {showEmptyHint ? (
        <p className="text-sm text-muted mt-2">{emptyHint}</p>
      ) : null}

      {showList ? (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 z-20 mt-1 max-h-72 overflow-auto rounded-lg border border-border bg-surface shadow-lg"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.place_id}
              role="option"
              aria-selected={i === activeIndex}
              className={`cursor-pointer px-4 py-2 ${i === activeIndex ? 'bg-accent-soft' : ''}`}
              onMouseEnter={() => setActiveIndex(i)}
              onMouseDown={(e) => {
                // mouseDown fires before blur — pick before the input loses focus.
                e.preventDefault();
                onSelect(s);
                setOpen(false);
              }}
            >
              <div className="font-medium">{s.primary_text}</div>
              {s.secondary_text ? (
                <div className="text-sm text-muted">{s.secondary_text}</div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {showNoResults ? (
        <p className="text-sm text-muted mt-2">{noResultsHint}</p>
      ) : null}
    </div>
  );
}
