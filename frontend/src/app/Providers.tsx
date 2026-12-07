import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LiveProvider } from "@/features/live-updates";
import { SelectionProvider } from "@/features/source";
import type { Source } from "@/shared/api/schemas";
import { TooltipProvider } from "@/shared/components/ui/tooltip";

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: 1, staleTime: 5_000, refetchOnWindowFocus: true } },
  });
}

export function Providers({
  children,
  client,
  initialSource,
}: {
  children: ReactNode;
  client: QueryClient;
  initialSource?: Source;
}) {
  return (
    <QueryClientProvider client={client}>
      <SelectionProvider initialSource={initialSource}>
        <LiveProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </LiveProvider>
      </SelectionProvider>
    </QueryClientProvider>
  );
}
