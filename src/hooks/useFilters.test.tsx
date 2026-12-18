import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect, it } from "vitest";

import { FiltersProvider, useFilters } from "./useFilters";

function Probe() {
  const filters = useFilters();
  const location = useLocation();

  return (
    <div>
      <output data-testid="search">{location.search}</output>
      <output data-testid="count">{filters.activeFilterCount}</output>
      <output data-testid="tags">{filters.selectedTags.join(",")}</output>
      <output data-testid="sort">{filters.sort}</output>
      <button onClick={() => filters.toggleTag("skin")}>tag</button>
      <button onClick={() => filters.toggleDuration("short")}>duration</button>
      <button onClick={() => filters.setSort("popular")}>sort</button>
      <button onClick={() => filters.clearFilters()}>clear</button>
    </div>
  );
}

function renderAt(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <FiltersProvider>
        <Probe />
      </FiltersProvider>
    </MemoryRouter>
  );
}

describe("FiltersProvider (URL-backed)", () => {
  it("reads initial filters and sort from the query string", () => {
    renderAt("/videos?q=paint&tags=skin&tags=40k&duration=short&sort=popular");
    expect(screen.getByTestId("tags")).toHaveTextContent("skin,40k");
    expect(screen.getByTestId("sort")).toHaveTextContent("popular");
    expect(screen.getByTestId("count")).toHaveTextContent("3");
  });

  it("writes filter changes to the URL while preserving unrelated params", () => {
    renderAt("/videos?q=paint");

    fireEvent.click(screen.getByText("tag"));
    expect(screen.getByTestId("search").textContent).toContain("q=paint");
    expect(screen.getByTestId("search").textContent).toContain("tags=skin");

    fireEvent.click(screen.getByText("duration"));
    expect(screen.getByTestId("search").textContent).toContain(
      "duration=short"
    );

    fireEvent.click(screen.getByText("sort"));
    expect(screen.getByTestId("search").textContent).toContain("sort=popular");

    fireEvent.click(screen.getByText("clear"));
    const search = screen.getByTestId("search").textContent ?? "";
    expect(search).toContain("q=paint");
    expect(search).not.toContain("tags=");
    expect(search).not.toContain("duration=");
    expect(search).toContain("sort=popular");
    expect(screen.getByTestId("count")).toHaveTextContent("0");
  });
});
