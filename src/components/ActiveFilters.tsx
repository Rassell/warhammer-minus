import { X } from "lucide-react";
import { useSearchParams } from "react-router";

import { useFilters } from "~/hooks/useFilters";
import { categoriesBySlug } from "~/lib/catalog";
import { DURATION_OPTIONS } from "~/lib/filters";

interface ActiveChip {
  key: string;
  label: string;
  onRemove: () => void;
}

/**
 * Removable chips for every active facet (and the search term).
 * Makes the URL-backed filter state visible and easy to clear one by one.
 */
export default function ActiveFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    selectedTags,
    selectedChannels,
    selectedCategories,
    durationBucket,
    activeFilterCount,
    toggleTag,
    toggleChannel,
    toggleCategory,
    setDurationBucket,
    clearFilters,
  } = useFilters();

  const query = searchParams.get("q")?.trim() ?? "";
  const durationLabel =
    durationBucket !== null
      ? DURATION_OPTIONS.find((option) => option.value === durationBucket)
          ?.label
      : undefined;

  const chips: ActiveChip[] = [];

  if (query !== "") {
    chips.push({
      key: `q:${query}`,
      label: `Búsqueda: «${query}»`,
      onRemove: () => {
        setSearchParams(
          (current) => {
            const next = new URLSearchParams(current);
            next.delete("q");
            return next;
          },
          { replace: true }
        );
      },
    });
  }

  for (const category of selectedCategories) {
    chips.push({
      key: `cat:${category}`,
      label: categoriesBySlug.get(category)?.name ?? category,
      onRemove: () => {
        toggleCategory(category);
      },
    });
  }

  for (const tag of selectedTags) {
    chips.push({
      key: `tag:${tag}`,
      label: `#${tag}`,
      onRemove: () => {
        toggleTag(tag);
      },
    });
  }

  for (const channel of selectedChannels) {
    chips.push({
      key: `channel:${channel}`,
      label: channel,
      onRemove: () => {
        toggleChannel(channel);
      },
    });
  }

  if (durationBucket !== null && durationLabel !== undefined) {
    chips.push({
      key: `duration:${durationBucket}`,
      label: durationLabel,
      onRemove: () => {
        setDurationBucket(null);
      },
    });
  }

  if (chips.length === 0) {
    return null;
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      aria-label="Filtros activos"
    >
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          className="border-gold-500/40 bg-gold-500/10 text-gold-200 hover:border-gold-400 hover:bg-gold-500/20 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors"
          aria-label={`Quitar filtro ${chip.label}`}
        >
          {chip.label}
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ))}

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={clearFilters}
          className="hover:text-gold-300 text-xs font-medium text-mist-400 underline-offset-2 transition-colors hover:underline"
        >
          Limpiar filtros
        </button>
      )}
    </div>
  );
}
