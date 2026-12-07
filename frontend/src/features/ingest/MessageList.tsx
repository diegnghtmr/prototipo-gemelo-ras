import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { messagesQuery, summaryQuery } from "@/shared/api/queries";
import { MESSAGE_STATUS, type MessageStatus, type RawMessage } from "@/shared/api/schemas";
import { Region } from "@/shared/components/Region";
import { Segmented } from "@/shared/components/Segmented";
import { MessageStatusTag } from "@/shared/components/MessageStatusTag";
import { EmptyState, ErrorState } from "@/shared/components/StateBlock";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatDateTime, TIME_ZONE_LABEL } from "@/shared/lib/time";
import { useLive } from "@/features/live-updates";
import { useSelection } from "@/features/source";
import { useTrace } from "@/features/trace";

type Filter = "all" | MessageStatus;
const LIMIT = 50;

const EMPTY: Record<Filter, { title: string; body: string }> = {
  all: { title: "Sin mensajes", body: "Todavía no llega ningún mensaje de este origen." },
  [MESSAGE_STATUS.VALID]: { title: "Sin mensajes válidos", body: "Ningún mensaje de este origen pasó las reglas de calidad." },
  [MESSAGE_STATUS.QUARANTINE]: { title: "Ningún mensaje en cuarentena", body: "Todo lo recibido de este origen era válido." },
};

/** Mensajes recientes, filtrables por estado. Cada uno abre su original. */
export function MessageList() {
  const { source } = useSelection();
  const { refetchInterval } = useLive();
  const [filter, setFilter] = useState<Filter>("all");
  const summary = useQuery(summaryQuery(source, refetchInterval));
  const messages = useQuery(messagesQuery(source, filter, refetchInterval));

  const counts = summary.data
    ? { all: summary.data.valid_messages + summary.data.quarantined_messages, valid: summary.data.valid_messages, quarantine: summary.data.quarantined_messages }
    : null;
  const label = (text: string, n: number | undefined) => (
    <>
      {text}
      {n !== undefined && " "}
      {n !== undefined && <span className="num font-normal text-ink-3">{n.toLocaleString("es-CO")}</span>}
    </>
  );

  return (
    <Region
      id="messages"
      title="Mensajes"
      meta={`Los ${LIMIT} más recientes del filtro elegido, en ${TIME_ZONE_LABEL}.`}
      actions={
        <Segmented<Filter>
          label="Filtrar mensajes por estado"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: label("Todos", counts?.all) },
            { value: MESSAGE_STATUS.VALID, label: label("Válidos", counts?.valid) },
            { value: MESSAGE_STATUS.QUARANTINE, label: label("En cuarentena", counts?.quarantine) },
          ]}
        />
      }
    >
      {messages.isPending && <Skeleton className="h-48" aria-label="Cargando mensajes" />}
      {messages.isError && <ErrorState title="No se pudieron cargar los mensajes" onRetry={() => void messages.refetch()} />}
      {messages.data?.length === 0 && <EmptyState title={EMPTY[filter].title}>{EMPTY[filter].body}</EmptyState>}
      {messages.data && messages.data.length > 0 && (
        <ul aria-label="Mensajes recientes" className="divide-y divide-rule overflow-hidden rounded-md border border-rule bg-sheet sm:grid sm:grid-cols-[max-content_max-content_minmax(0,1fr)]">
          {messages.data.map((m) => (
            <MessageItem key={m.id} message={m} />
          ))}
        </ul>
      )}
    </Region>
  );
}

function MessageItem({ message }: { message: RawMessage }) {
  const { open } = useTrace();
  const quarantined = message.status === MESSAGE_STATUS.QUARANTINE;
  return (
    // Cuadrícula compartida (subgrid): cada columna mide lo que su contenido más ancho, en todas las filas.
    <li className="sm:col-span-3 sm:grid sm:grid-cols-subgrid">
      <button
        type="button"
        onClick={() => open({ messageId: message.id })}
        className="grid w-full grid-cols-1 gap-1 px-3 py-2.5 text-left transition-colors duration-100 sm:col-span-3 sm:grid-cols-subgrid sm:gap-x-5 [@media(hover:hover)]:hover:bg-inset"
      >
        <span className="num text-body-sm text-ink-2">
          <time dateTime={message.received_at}>{formatDateTime(message.received_at)}</time>
        </span>
        <span>
          <MessageStatusTag message={message} />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="font-mono text-caption leading-5 [overflow-wrap:anywhere] text-ink-2">{message.topic}</span>
          {message.error ? (
            <span className={quarantined ? "text-body-sm text-fault" : "text-body-sm text-delay"}>{message.error}</span>
          ) : (
            <span className="truncate font-mono text-caption text-ink-3">{message.payload}</span>
          )}
        </span>
      </button>
    </li>
  );
}
