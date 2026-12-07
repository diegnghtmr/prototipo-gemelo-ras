import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithProviders } from "@/test/render";
import { server } from "@/mocks/server";
import { App } from "./App";

afterEach(() => {
  window.location.hash = "";
});

async function readingsList() {
  return screen.findByRole("list", { name: "Lecturas por variable" });
}

async function rowOf(name: string) {
  const list = await readingsList();
  const label = await within(list).findByText(name);
  return label.closest("li")!;
}

describe("Monitoreo", () => {
  it("muestra «Sin dato» y no 0 cuando una variable no tiene lectura", async () => {
    renderWithProviders(<App />);
    const ph = await rowOf("pH");
    expect(within(ph).getByText("Sin dato")).toBeInTheDocument();
    expect(ph).not.toHaveTextContent(/\b0\b/);

    const oxd = await rowOf("Oxígeno disuelto");
    expect(oxd).toHaveTextContent("6,4");
    expect(oxd).toHaveTextContent("mg/L");
  });

  it("muestra una variable no reconocida solo en la estación que la envió, marcada", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />);
    const cond = await rowOf("cond");
    expect(within(cond).getByText("No reconocida")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Estanque 2/ }));
    const list = await readingsList();
    await waitFor(() => expect(within(list).getByText("Oxígeno disuelto").closest("li")).toHaveTextContent("4,1"));
    expect(within(list).queryByText("cond")).not.toBeInTheDocument();
  });

  it("nombra las estaciones en palabras y expresa la frescura con texto", async () => {
    renderWithProviders(<App />);
    const rail = await screen.findByRole("list", { name: "Estaciones" });
    const tebaida1 = (await within(rail).findByRole("button", { name: /Estanque 1/ })).closest("li")!;
    expect(tebaida1).toHaveTextContent("Tebaida, unidad productiva 1");
    expect(within(tebaida1).getByText("Reciente")).toBeInTheDocument();
    expect(within(rail).getByRole("button", { name: /Estanque 1/ })).toHaveAttribute("aria-current", "true");

    const circasia = within(rail).getByRole("button", { name: /Estanque 7/ }).closest("li")!;
    expect(within(circasia).getByText("Sin configurar")).toBeInTheDocument();
    const tebaida2 = within(rail).getByRole("button", { name: /Estanque 2/ }).closest("li")!;
    expect(within(tebaida2).getByText("Con retraso")).toBeInTheDocument();
    const montenegro = within(rail).getByRole("button", { name: /Estanque 3/ }).closest("li")!;
    expect(within(montenegro).getByText("Sin lecturas")).toBeInTheDocument();
  });

  it("cambia los datos al elegir el origen de prueba y lo dice", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />);
    expect(await screen.findByTestId("source-notice")).toHaveTextContent("broker MQTT real");

    await user.click(screen.getByRole("radio", { name: "Datos de prueba" }));

    const rail = await screen.findByRole("list", { name: "Estaciones" });
    const monteria = (await within(rail).findByRole("button", { name: /Estanque 1/ })).closest("li")!;
    expect(monteria).toHaveTextContent("Monteria, unidad productiva 1");
    expect(within(monteria).getByText("Histórico")).toBeInTheDocument();
    expect(within(rail).queryByText(/Tebaida/)).not.toBeInTheDocument();
    expect(screen.getByTestId("source-notice")).toHaveTextContent("Montería, 2024");

    const ph = await rowOf("pH");
    await waitFor(() => expect(ph).toHaveTextContent("7,6"));
  });

  it("elige la variable del gráfico desde su fila", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />);
    expect(await screen.findByRole("heading", { level: 2, name: /Oxígeno disuelto en el rango/ })).toBeInTheDocument();

    await user.click(within(await rowOf("Temperatura del agua")).getByRole("button", { name: /^Temperatura del agua/ }));

    expect(await screen.findByRole("heading", { level: 2, name: /Temperatura del agua en el rango/ })).toBeInTheDocument();
    expect(within(await rowOf("Temperatura del agua")).getByRole("button", { name: /^Temperatura del agua/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("ofrece la serie como tabla, con horas de Bogotá", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, "prueba");
    await user.click(await screen.findByRole("radio", { name: "Tabla" }));

    const table = await screen.findByRole("table", { name: /Oxígeno disuelto/ });
    expect(within(table).getByRole("columnheader", { name: /Hora/ })).toBeInTheDocument();
    expect(within(table).getAllByRole("row").length).toBeGreaterThan(10);
  });

  it("resume el rango elegido en cada fila con mínimo y máximo", async () => {
    renderWithProviders(<App />, "prueba");
    const oxd = await rowOf("Oxígeno disuelto");
    await waitFor(() => expect(within(oxd).getByTestId("range-extremes")).toHaveTextContent(/Mín .+Máx .+/));
  });
});

describe("Traza del dato", () => {
  it("abre el mensaje original de una lectura con su clave resaltada y devuelve el foco", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />);
    const oxd = await rowOf("Oxígeno disuelto");
    const trigger = within(oxd).getByRole("button", { name: "Ver mensaje original de Oxígeno disuelto" });
    await user.click(trigger);

    const dialog = await screen.findByRole("dialog", { name: "Mensaje original" });
    expect(await within(dialog).findByText("ES/Tebaida/1/MED/LECTURA")).toBeInTheDocument();
    const mark = within(dialog).getByText(/"oxd": 6.4/, { selector: "mark" });
    expect(mark).toBeInTheDocument();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });
});

describe("Ingesta", () => {
  it("se abre desde la navegación y resume el recorrido de los datos", async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />);
    await user.click(await screen.findByRole("link", { name: "Ingesta" }));

    expect(window.location.hash).toBe("#/ingesta");
    expect(screen.getByRole("link", { name: "Ingesta" })).toHaveAttribute("aria-current", "page");
    const summary = await screen.findByRole("list", { name: "Recorrido de los datos" });
    expect(within(summary).getByText("Válidos").closest("li")).toHaveTextContent("4");
    expect(within(summary).getByText("En cuarentena").closest("li")).toHaveTextContent("2");
  });

  it("filtra la cuarentena con su conteo y muestra el error de cada mensaje", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/ingesta";
    renderWithProviders(<App />);
    await user.click(await screen.findByRole("radio", { name: /En cuarentena 2/ }));

    const list = await screen.findByRole("list", { name: "Mensajes recientes" });
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(2));
    expect(within(list).getByText(/no es JSON válido/)).toBeInTheDocument();
    expect(within(list).getByText("Falta la clave obligatoria «t_medida».")).toBeInTheDocument();
  });

  it("muestra el original tal cual cuando no es JSON", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/ingesta";
    renderWithProviders(<App />);
    const list = await screen.findByRole("list", { name: "Mensajes recientes" });
    await user.click(await within(list).findByRole("button", { name: /no es JSON válido/ }));

    const dialog = await screen.findByRole("dialog", { name: "Mensaje original" });
    expect(await within(dialog).findByText("oxd=6.1;t_agua=27.9")).toBeInTheDocument();
  });

  it("dice cuando un mensaje válido llegó con observaciones", async () => {
    server.use(
      http.get("*/api/messages", () =>
        HttpResponse.json([
          {
            id: 7,
            received_at: "2026-12-07T20:48:01Z",
            topic: "ES/Monteria/2/MED/LECTURA",
            payload: '{"valores":{"oxd":"error"}}',
            status: "valid",
            error: "Valor no numérico descartado: oxd='error'",
          },
        ]),
      ),
    );
    window.location.hash = "#/ingesta";
    renderWithProviders(<App />);
    const list = await screen.findByRole("list", { name: "Mensajes recientes" });
    expect(await within(list).findByText("Válido con observaciones")).toBeInTheDocument();
    expect(within(list).getByText("Valor no numérico descartado: oxd='error'")).toBeInTheDocument();
  });

  it("muestra la hora de recepción en America/Bogota", async () => {
    server.use(
      http.get("*/api/messages", () =>
        HttpResponse.json([
          { id: 1, received_at: "2026-12-07T19:00:00Z", topic: "ES/Tebaida/1/MED/LECTURA", payload: "{}", status: "valid", error: null },
        ]),
      ),
    );
    window.location.hash = "#/ingesta";
    renderWithProviders(<App />);
    expect(await screen.findByText("2026-12-07 14:00:00")).toBeInTheDocument();
  });
});

describe("Errores y estado", () => {
  it("trata una respuesta con forma inesperada como error, no como datos", async () => {
    server.use(http.get("*/api/stations", () => HttpResponse.json([{ key: "x" }])));
    renderWithProviders(<App />);
    expect(await screen.findByText("No se pudieron cargar las estaciones")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Reintentar" }).length).toBeGreaterThan(0);
  });

  it("indica que el servicio no responde", async () => {
    server.use(http.get("*/api/health", () => HttpResponse.error()));
    renderWithProviders(<App />);
    expect(await within(await screen.findByTestId("connection-status")).findByText("Servicio sin respuesta")).toBeInTheDocument();
  });

  it("indica desconectado y que aún no llegan mensajes", async () => {
    server.use(
      http.get("*/api/health", () =>
        HttpResponse.json({
          status: "ok",
          db: true,
          sources: { broker: { connected: false, last_message_at: null }, prueba: { connected: true, last_message_at: null } },
        }),
      ),
    );
    window.location.hash = "#/ingesta";
    renderWithProviders(<App />);
    expect(await within(await screen.findByTestId("connection-status")).findByText("Desconectado")).toBeInTheDocument();
    expect(await screen.findByText("Aún no se ha recibido ningún mensaje")).toBeInTheDocument();
  });
});
