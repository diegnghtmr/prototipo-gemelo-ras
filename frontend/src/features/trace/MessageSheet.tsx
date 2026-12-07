import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { RefObject } from "react";
import { ApiError } from "@/shared/api/client";
import { messageQuery } from "@/shared/api/queries";
import { MessageStatusTag } from "@/shared/components/MessageStatusTag";
import { ErrorState } from "@/shared/components/StateBlock";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatDateTime, TIME_ZONE_LABEL } from "@/shared/lib/time";
import { cn } from "@/shared/lib/utils";
import { payloadLines } from "./payload";
import type { TraceTarget } from "./TraceContext";

/** UI-003: el mensaje tal como llegó. Lateral en escritorio, a pantalla completa en el celular. */
export function MessageSheet({
  target,
  onClose,
  returnFocusTo,
}: {
  target: TraceTarget | null;
  onClose: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog.Root open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <Dialog.Content
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocusTo.current?.focus();
          }}
          className={cn(
            "fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-sheet shadow-lift outline-none sm:w-[34rem] sm:border-l sm:border-rule",
            "duration-150 ease-(--ease-out) data-[state=open]:animate-in data-[state=open]:slide-in-from-right-8 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
          )}
        >
          <header className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3">
            <Dialog.Title className="title-md">Mensaje original</Dialog.Title>
            <Dialog.Close className="inline-flex h-10 items-center gap-1.5 rounded px-3 text-body-sm font-semibold text-ink-2 [@media(hover:hover)]:hover:bg-inset">
              <X aria-hidden="true" className="size-4" />
              Cerrar
            </Dialog.Close>
          </header>
          <Dialog.Description className="sr-only">
            El mensaje MQTT exactamente como se recibió, con su tópico, hora y estado.
          </Dialog.Description>
          {target && <MessageBody target={target} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function MessageBody({ target }: { target: TraceTarget }) {
  const { data, isPending, isError, error, refetch } = useQuery(messageQuery(target.messageId));
  if (isPending) {
    return (
      <div className="flex flex-col gap-3 p-5" aria-busy="true" aria-label="Cargando el mensaje">
        <Skeleton className="h-16" />
        <Skeleton className="h-48" />
      </div>
    );
  }
  if (isError) {
    const missing = error instanceof ApiError && error.status === 404;
    return (
      <div className="p-5">
        {missing ? (
          <p className="text-body-md text-ink-2">Este mensaje no está en la base. Puede haberse borrado al limpiar los datos de prueba.</p>
        ) : (
          <ErrorState title="No se pudo cargar el mensaje" onRetry={() => void refetch()} />
        )}
      </div>
    );
  }
  const lines = payloadLines(data.payload, target.highlight);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-body-sm">
        <dt className="text-ink-3">Estado</dt>
        <dd>
          <MessageStatusTag message={data} />
        </dd>
        {data.error && (
          <>
            <dt className="text-ink-3">{data.status === "quarantine" ? "Motivo" : "Observaciones"}</dt>
            <dd className="text-ink">{data.error}</dd>
          </>
        )}
        <dt className="text-ink-3">Tópico</dt>
        <dd className="font-mono text-caption leading-5 [overflow-wrap:anywhere] text-ink">{data.topic}</dd>
        <dt className="text-ink-3">Recibido</dt>
        <dd className="num text-ink">
          <time dateTime={data.received_at}>{formatDateTime(data.received_at)}</time>
          <span className="text-ink-3"> ({TIME_ZONE_LABEL})</span>
        </dd>
        <dt className="text-ink-3">Número</dt>
        <dd className="num text-ink">{data.id}</dd>
      </dl>
      <figure className="flex flex-col gap-1.5">
        <figcaption className="label-md text-ink-2">
          {target.highlight ? `Contenido; resaltada la clave «${target.highlight}»` : "Contenido, tal como llegó"}
        </figcaption>
        <pre className="overflow-x-auto rounded bg-inset p-3 font-mono text-caption leading-relaxed text-ink">
          {lines.map((line, i) =>
            line.marked ? (
              <mark key={i} className="-mx-3 block bg-tinta-wash px-3 text-ink shadow-[inset_3px_0_0_var(--tinta)]">
                {line.text}
              </mark>
            ) : (
              <span key={i} className="block whitespace-pre-wrap [overflow-wrap:anywhere]">
                {line.text}
              </span>
            ),
          )}
        </pre>
      </figure>
    </div>
  );
}
