import { SourceBar } from "@/features/source";
import { TraceProvider } from "@/features/trace";
import { AppHeader } from "./AppHeader";
import { DemoBanner } from "./DemoBanner";
import { ErrorBoundary } from "./ErrorBoundary";
import { IngestView } from "./IngestView";
import { MonitorView } from "./MonitorView";
import { useView } from "./useView";

export function App() {
  const view = useView();
  return (
    <TraceProvider>
      <div className="min-h-dvh bg-canvas">
        <a
          href="#main"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("main")?.focus();
          }}
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-tinta focus:px-3 focus:py-2 focus:text-primary-foreground"
        >
          Saltar al contenido
        </a>
        <DemoBanner />
        <AppHeader view={view} />
        <SourceBar />
        <main id="main" tabIndex={-1} className="outline-none">
          <ErrorBoundary key={view}>{view === "ingesta" ? <IngestView /> : <MonitorView />}</ErrorBoundary>
        </main>
      </div>
    </TraceProvider>
  );
}
