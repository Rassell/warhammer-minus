import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Catches render errors (including stale lazy-chunk failures after a deploy)
 * and shows a recoverable fallback instead of a blank page.
 */
export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const message = String(error?.message ?? "");
    const isChunkError =
      message.includes("Failed to fetch dynamically imported module") ||
      message.includes("Importing a module script failed");

    if (isChunkError && sessionStorage.getItem("wm-chunk-reload") !== "1") {
      sessionStorage.setItem("wm-chunk-reload", "1");
      window.location.reload();
      return;
    }

    console.error("Unhandled UI error", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="border-ink-800 bg-ink-900/60 mx-auto max-w-lg rounded-2xl border p-6 text-center">
          <h1 className="text-lg font-semibold text-mist-100">
            Algo ha fallado al cargar esta página
          </h1>
          <p className="mt-2 text-sm text-mist-400">
            Puede deberse a una actualización del sitio. Recarga para continuar.
          </p>
          <button
            type="button"
            onClick={() => {
              window.location.reload();
            }}
            className="bg-gold-500 text-ink-950 hover:bg-gold-400 mt-4 rounded-full px-4 py-2 text-sm font-semibold transition-colors"
          >
            Recargar página
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
