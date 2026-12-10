import { useEffect, useState } from "react";
import { filterMovies, getCollections } from "./api/client";
import BulkEditPanel from "./components/BulkEditPanel";
import FilterBuilder from "./components/FilterBuilder";
import { IconAlert, IconRefresh, IconSearch, Spinner } from "./components/Icons";
import MovieTable from "./components/MovieTable";
import type { Collection, FilterGroup, ItemKind, Movie } from "./types";
import { newGroup } from "./types";

const KIND_LABELS: Record<ItemKind, string> = { Movie: "Movies", Series: "Series", all: "Both" };

export default function App() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState<"search" | "refresh" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterGroup>(newGroup("AND"));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hasSearched, setHasSearched] = useState(false);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [kind, setKind] = useState<ItemKind>("all");

  // Only feeds suggestions and the bulk-edit picker; a failure here is non-fatal.
  const loadCollections = () =>
    getCollections()
      .then(setCollections)
      .catch(() => {});

  useEffect(() => {
    loadCollections();
  }, []);

  const search = async (refresh = false, k: ItemKind = kind) => {
    setLoading(refresh ? "refresh" : "search");
    setError(null);
    try {
      const data = await filterMovies(filter.children.length > 0 ? filter : null, refresh, k);
      setMovies(data);
      setSelected(new Set());
      setHasSearched(true);
      loadCollections();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(null);
    }
  };

  const busy = loading !== null;

  return (
    <>
      <a className="skip-link" href="#results">
        Skip to results
      </a>
      <div className="app">
        <header className="app-header">
          <h1>jelly_stat</h1>
          <fieldset className="segmented" disabled={busy}>
            <legend className="visually-hidden">Work on</legend>
            {(["Movie", "Series", "all"] as ItemKind[]).map((k) => (
              <label key={k}>
                <input
                  type="radio"
                  name="item-kind"
                  checked={kind === k}
                  onChange={() => {
                    setKind(k);
                    // Re-run at once so the selection never holds items of the other kind.
                    if (hasSearched) search(false, k);
                  }}
                />
                {KIND_LABELS[k]}
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => search(true)}
            disabled={busy}
            title="Reload the list from Jellyfin, bypassing the cache"
          >
            {loading === "refresh" ? <Spinner /> : <IconRefresh />}
            Refresh from Jellyfin
          </button>
        </header>

        <main>
          <section aria-labelledby="filters-title">
            <h2 id="filters-title">Filters</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                search(false);
              }}
            >
              <FilterBuilder node={filter} onChange={setFilter} />
              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {loading === "search" ? <Spinner /> : <IconSearch />}
                  Search
                </button>
                <span className="muted">Leave the filters empty to list everything.</span>
              </div>
            </form>
          </section>

          {error && (
            <p className="alert alert-error" role="alert">
              <IconAlert /> <span>{error}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => search(false)} disabled={busy}>
                Retry
              </button>
            </p>
          )}

          <section id="results" aria-labelledby="results-title" aria-busy={busy}>
            <h2 id="results-title">
              {kind === "all" ? "Movies & series" : KIND_LABELS[kind]}
              {hasSearched && <span className="count">{movies.length}</span>}
            </h2>
            {busy && !hasSearched ? (
              <div className="skeleton-list" aria-label="Loading" role="status">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="skeleton-row" />
                ))}
              </div>
            ) : hasSearched ? (
              <div className={busy ? "is-loading" : undefined}>
                <MovieTable movies={movies} selected={selected} onSelectionChange={setSelected} />
              </div>
            ) : (
              <p className="muted">Set up your filters (or none) and press Search to see results.</p>
            )}
          </section>
        </main>
      </div>

      <datalist id="collection-names">
        {collections.map((c) => (
          <option key={c.id} value={c.name} />
        ))}
      </datalist>

      <BulkEditPanel
        selectedMovies={movies.filter((m) => selected.has(m.id))}
        collections={collections}
        onClear={() => setSelected(new Set())}
        onApplied={() => search(true)}
      />
    </>
  );
}
