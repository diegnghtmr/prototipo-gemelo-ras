import { Component, type ReactNode } from "react";

/** Si una vista falla al dibujarse, se dice y se ofrece recargar en vez de dejar la página en blanco. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto flex max-w-prose flex-col items-start gap-3 px-4 py-10">
        <p className="title-md">No se pudo mostrar esta vista</p>
        <p className="text-body-md text-ink-2">
          La interfaz encontró un error inesperado. Los datos no se perdieron: recargue la página para intentarlo de nuevo.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="h-10 rounded border border-control-edge bg-sheet px-4 text-body-sm font-semibold text-ink"
        >
          Recargar la página
        </button>
      </div>
    );
  }
}
