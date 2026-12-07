import { setupServer } from "msw/node";
import { handlers, wsHandlers } from "./handlers";

export const server = setupServer(...handlers, ...wsHandlers);
