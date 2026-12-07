import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { Providers, createQueryClient } from "@/app/Providers";
import type { Source } from "@/shared/api/schemas";

export function renderWithProviders(ui: ReactElement, initialSource: Source = "broker") {
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false, staleTime: 0 } });
  return render(
    <Providers client={client} initialSource={initialSource}>
      {ui}
    </Providers>,
  );
}
