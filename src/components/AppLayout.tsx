import { Suspense } from "react";
import { Outlet } from "react-router";

import { FiltersProvider } from "~/hooks/useFilters";
import { LibraryProvider } from "~/hooks/useLibrary";
import { SidebarProvider, useSidebar } from "~/hooks/useSidebar";
import { cn } from "~/lib/cn";

import ErrorBoundary from "./ErrorBoundary";
import Footer from "./Footer";
import Header from "./Header";
import MobileNav from "./MobileNav";
import PageLoader from "./PageLoader";
import ScrollToTop from "./ScrollToTop";
import Sidebar from "./Sidebar";

function AppShell() {
  const { isCollapsed } = useSidebar();

  return (
    <div className="bg-ink-950 min-h-screen text-mist-100">
      <a
        href="#contenido"
        className="focus:bg-gold-500 focus:text-ink-950 sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Saltar al contenido
      </a>

      <Header />
      <Sidebar />

      <div
        className={cn(
          "flex min-h-[calc(100vh-3.5rem)] flex-col pt-14 transition-[padding] duration-200",
          isCollapsed ? "lg:pl-[76px]" : "lg:pl-60"
        )}
      >
        <ScrollToTop />

        <main
          id="contenido"
          className="mx-auto w-full max-w-[1600px] flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-16"
        >
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>

        <Footer />
      </div>

      <MobileNav />
    </div>
  );
}

/**
 * Application shell.
 *
 * Owns the persistent chrome (header, collapsible sidebar, mobile tabs, footer),
 * the URL-backed global filter state and the local library.
 */
export default function AppLayout() {
  return (
    <SidebarProvider>
      <FiltersProvider>
        <LibraryProvider>
          <AppShell />
        </LibraryProvider>
      </FiltersProvider>
    </SidebarProvider>
  );
}
