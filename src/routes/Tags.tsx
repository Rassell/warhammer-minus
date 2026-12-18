import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Hash, Search } from "lucide-react";
import { Link } from "react-router";

import Breadcrumbs from "~/components/Breadcrumbs";
import { tagsWithCounts, videos } from "~/lib/catalog";
import { normalizeText } from "~/lib/text";
import { canonicalUrl, SITE_NAME } from "~/lib/seo";

export default function Tags() {
  const [filter, setFilter] = useState("");

  const visible = useMemo(() => {
    const needle = normalizeText(filter);
    if (needle === "") {
      return tagsWithCounts;
    }
    return tagsWithCounts.filter(({ tag }) =>
      normalizeText(tag).includes(needle)
    );
  }, [filter]);

  const url = canonicalUrl("/tags");

  return (
    <>
      <Helmet>
        <title>{`Etiquetas - ${SITE_NAME}`}</title>
        <meta
          name="description"
          content="Todas las etiquetas del catálogo de tutoriales de pintura de Warhammer, ordenadas por número de vídeos."
        />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={`Etiquetas - ${SITE_NAME}`} />
        <meta property="og:url" content={url} />
        <meta property="og:type" content="website" />
      </Helmet>

      <Breadcrumbs
        items={[{ label: "Inicio", to: "/" }, { label: "Etiquetas" }]}
      />

      <header>
        <p className="text-gold-400 text-[11px] font-semibold tracking-widest uppercase">
          Biblioteca
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
          Etiquetas
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist-400">
          El catálogo usa {tagsWithCounts.length} etiquetas asignadas a mano
          para clasificar {videos.length} tutoriales. Entra en una etiqueta para
          ver todos sus vídeos.
        </p>
      </header>

      <div className="relative mt-6 max-w-md">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-mist-500"
          aria-hidden="true"
        />
        <input
          type="search"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value);
          }}
          placeholder="Filtrar etiquetas"
          aria-label="Filtrar etiquetas"
          className="border-ink-600 bg-ink-900 hover:border-ink-500 focus:border-gold-500/70 focus:bg-ink-850 h-10 w-full rounded-full border pr-4 pl-9 text-sm text-mist-100 transition-colors placeholder:text-mist-500 focus:outline-none"
        />
      </div>

      {visible.length > 0 ? (
        <div className="mt-6 flex flex-wrap gap-2">
          {visible.map(({ tag, count }) => (
            <Link
              key={tag}
              to={`/tags/${encodeURIComponent(tag)}`}
              className="border-ink-700 bg-ink-900 hover:border-gold-500/50 hover:text-gold-300 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm text-mist-300 transition-colors"
            >
              <Hash className="h-3.5 w-3.5 text-mist-600" aria-hidden="true" />
              {tag}
              <span className="text-[11px] text-mist-600 tabular-nums">
                {count}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-6 text-sm text-mist-500">
          No hay etiquetas que coincidan con «{filter}».
        </p>
      )}
    </>
  );
}
