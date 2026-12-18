import { render, screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";

import VideoMetadata from "~/components/VideoMetadata";
import { FiltersProvider } from "~/hooks/useFilters";
import { LibraryProvider } from "~/hooks/useLibrary";
import { videos } from "~/lib/catalog";

import Home from "./Home";
import Library from "./Library";
import Tags from "./Tags";
import Videos from "./Videos";

function renderRoute(element: React.ReactNode, entry = "/") {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[entry]}>
        <FiltersProvider>
          <LibraryProvider>{element}</LibraryProvider>
        </FiltersProvider>
      </MemoryRouter>
    </HelmetProvider>
  );
}

describe("route smoke tests", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders the home feed", () => {
    renderRoute(<Home />);
    expect(screen.getByText("Añadidos recientemente")).toBeInTheDocument();
    expect(screen.getByText("Más vistos")).toBeInTheDocument();
  });

  it("renders the videos page with the URL filter applied", () => {
    renderRoute(<Videos />, "/videos?tags=skin");
    expect(screen.getByRole("heading", { name: "Vídeos" })).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`de ${videos.length} vídeos`))
    ).toBeInTheDocument();
    expect(screen.getByText("#skin")).toBeInTheDocument();
  });

  it("renders the tags index", () => {
    renderRoute(<Tags />, "/tags");
    expect(
      screen.getByRole("heading", { name: "Etiquetas" })
    ).toBeInTheDocument();
    expect(screen.getByText("40k")).toBeInTheDocument();
  });

  it("renders the local library empty state", () => {
    renderRoute(<Library />, "/library");
    expect(
      screen.getByRole("heading", { name: "Mi biblioteca" })
    ).toBeInTheDocument();
    expect(screen.getByText("No tienes vídeos guardados")).toBeInTheDocument();
  });

  it("renders video metadata with a lazily loaded description", () => {
    const video = videos[0];
    renderRoute(
      <VideoMetadata video={video} description="Descripción de prueba" />,
      `/video/${video.videoId}`
    );
    expect(
      screen.getByRole("heading", { name: video.title })
    ).toBeInTheDocument();
    expect(screen.getByText("Descripción de prueba")).toBeInTheDocument();
    expect(screen.getByText("Ver más tarde")).toBeInTheDocument();
  });
});
