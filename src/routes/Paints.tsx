import { useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Palette } from "lucide-react";
import { Link, useSearchParams } from "react-router";

import Breadcrumbs from "~/components/Breadcrumbs";
import { paintBrands, paints } from "~/lib/paints";
import { canonicalUrl, SITE_NAME } from "~/lib/seo";

export default function Paints() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedBrand = searchParams.get("brand") ?? "";

  const visible = useMemo(() => {
    if (selectedBrand === "") {
      return paints;
    }
    return paints.filter((paint) => paint.brand === selectedBrand);
  }, [selectedBrand]);

  const selectBrand = (brand: string) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (brand === "") {
          next.delete("brand");
        } else {
          next.set("brand", brand);
        }
        return next;
      },
      { replace: true }
    );
  };

  const url = canonicalUrl("/paints");

  return (
    <>
      <Helmet>
        <title>{`Pinturas - ${SITE_NAME}`}</title>
        <meta
          name="description"
          content="Explora los tutoriales de pintura de Warhammer por las pinturas que usan: Citadel, Warhammer, AK Interactive, Two Thin Coats y más."
        />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={`Pinturas - ${SITE_NAME}`} />
        <meta property="og:url" content={url} />
        <meta property="og:type" content="website" />
      </Helmet>

      <Breadcrumbs
        items={[{ label: "Inicio", to: "/" }, { label: "Pinturas" }]}
      />

      <header>
        <p className="text-gold-400 text-[11px] font-semibold tracking-widest uppercase">
          Biblioteca
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
          Pinturas
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist-400">
          Las pinturas que aparecen en las descripciones de los vídeos,
          extraídas automáticamente. Entra en una pintura para ver los
          tutoriales que la mencionan.
        </p>
        <p className="mt-2 text-sm text-mist-500">
          {paints.length} pinturas en {visible.length} resultados
        </p>
      </header>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            selectBrand("");
          }}
          aria-pressed={selectedBrand === ""}
          className={
            selectedBrand === ""
              ? "border-gold-500/60 bg-gold-500/15 text-gold-300 rounded-full border px-3 py-1.5 text-xs"
              : "border-ink-700 bg-ink-900 hover:border-ink-600 rounded-full border px-3 py-1.5 text-xs text-mist-400 transition-colors hover:text-mist-100"
          }
        >
          Todas
          <span className="ml-1.5 text-[10px] tabular-nums opacity-70">
            {paints.length}
          </span>
        </button>
        {paintBrands.map(({ brand, count }) => {
          const active = selectedBrand === brand;
          return (
            <button
              key={brand}
              type="button"
              onClick={() => {
                selectBrand(brand);
              }}
              aria-pressed={active}
              className={
                active
                  ? "border-gold-500/60 bg-gold-500/15 text-gold-300 rounded-full border px-3 py-1.5 text-xs"
                  : "border-ink-700 bg-ink-900 hover:border-ink-600 rounded-full border px-3 py-1.5 text-xs text-mist-400 transition-colors hover:text-mist-100"
              }
            >
              {brand}
              <span className="ml-1.5 text-[10px] tabular-nums opacity-70">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map((paint) => (
          <Link
            key={paint.slug}
            to={`/paints/${paint.slug}`}
            className="group border-ink-800 bg-ink-900/50 hover:border-ink-600 flex items-center gap-3 rounded-xl border p-3 transition-colors"
          >
            <span className="bg-ink-800 text-gold-400 grid h-10 w-10 shrink-0 place-items-center rounded-lg">
              <Palette className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="group-hover:text-gold-300 truncate text-sm font-medium text-mist-100 transition-colors">
                {paint.name}
              </p>
              <p className="truncate text-xs text-mist-500">
                {paint.brand} · {paint.range}
              </p>
            </div>
            <span className="bg-ink-800 shrink-0 rounded-full px-2 py-0.5 text-[11px] text-mist-400 tabular-nums">
              {paint.count}
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
