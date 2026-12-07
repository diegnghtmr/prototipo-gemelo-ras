import { setupWorker } from "msw/browser";
import { handlers, wsHandlers } from "./handlers";

export async function startMockWorker(): Promise<void> {
  const worker = setupWorker(...handlers, ...wsHandlers);
  await worker.start({
    onUnhandledFrame: "bypass",
    quiet: true,
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  });
}
