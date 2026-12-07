import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { wsUrl } from "@/shared/api/client";
import { wsEventSchema, type Source } from "@/shared/api/schemas";
import { useSelection } from "@/features/source";
import { backoffDelay } from "./backoff";

export const LIVE_STATE = {
  CONNECTING: "connecting",
  LIVE: "live",
  RECONNECTING: "reconnecting",
  POLLING: "polling",
} as const;

export type LiveState = (typeof LIVE_STATE)[keyof typeof LIVE_STATE];

export const POLL_INTERVAL_MS = 10_000;
const FAILURES_BEFORE_POLLING = 2;
const INVALIDATE_THROTTLE_MS = 1_000;

interface LiveValue {
  state: LiveState;
  /** `false` cuando el WebSocket empuja los cambios; de lo contrario, sondeo periódico. */
  refetchInterval: number | false;
}

const LiveContext = createContext<LiveValue>({ state: LIVE_STATE.POLLING, refetchInterval: POLL_INTERVAL_MS });

export function LiveProvider({ children }: { children: ReactNode }) {
  const { source } = useSelection();
  // `key`: al cambiar de origen se abre un canal nuevo con estado inicial limpio.
  return (
    <LiveChannel key={source} source={source}>
      {children}
    </LiveChannel>
  );
}

function LiveChannel({ source, children }: { source: Source; children: ReactNode }) {
  const state = useLiveSocket(source);
  const value: LiveValue = {
    state,
    refetchInterval: state === LIVE_STATE.LIVE ? false : POLL_INTERVAL_MS,
  };
  return <LiveContext value={value}>{children}</LiveContext>;
}

export function useLive(): LiveValue {
  return use(LiveContext);
}

function useLiveSocket(source: Source): LiveState {
  const queryClient = useQueryClient();
  const [state, setState] = useState<LiveState>(() =>
    typeof WebSocket === "undefined" ? LIVE_STATE.POLLING : LIVE_STATE.CONNECTING,
  );
  const throttle = useRef<number | null>(null);

  useEffect(() => {
    if (typeof WebSocket === "undefined") return;
    let socket: WebSocket | null = null;
    let retryTimer: number | null = null;
    let failures = 0;
    let disposed = false;

    const refresh = () => {
      if (throttle.current !== null) return;
      throttle.current = window.setTimeout(() => {
        throttle.current = null;
        void queryClient.invalidateQueries({ queryKey: ["api"] });
      }, INVALIDATE_THROTTLE_MS);
    };

    const scheduleRetry = () => {
      if (disposed) return;
      failures += 1;
      setState(failures >= FAILURES_BEFORE_POLLING ? LIVE_STATE.POLLING : LIVE_STATE.RECONNECTING);
      retryTimer = window.setTimeout(connect, backoffDelay(failures));
    };

    function connect() {
      if (disposed) return;
      try {
        socket = new WebSocket(wsUrl("/ws", { source }));
      } catch {
        scheduleRetry();
        return;
      }
      socket.onopen = () => {
        failures = 0;
        setState(LIVE_STATE.LIVE);
        // Se recupera lo ocurrido mientras no había conexión.
        refresh();
      };
      socket.onmessage = (event: MessageEvent<unknown>) => {
        try {
          const parsed = wsEventSchema.safeParse(JSON.parse(String(event.data)));
          if (parsed.success) refresh();
        } catch {
          /* mensaje que no es JSON: se ignora */
        }
      };
      socket.onclose = () => {
        socket = null;
        scheduleRetry();
      };
      socket.onerror = () => {
        socket?.close();
      };
    }

    connect();
    return () => {
      disposed = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (throttle.current !== null) {
        window.clearTimeout(throttle.current);
        throttle.current = null;
      }
      if (socket) {
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
      }
    };
  }, [source, queryClient]);

  return state;
}
