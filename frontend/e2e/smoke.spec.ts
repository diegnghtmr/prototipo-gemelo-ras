import { expect, test } from "@playwright/test";

async function noHorizontalOverflow(page: import("@playwright/test").Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test("monitoreo: planilla, traza del dato y cambio de origen", async ({ page }) => {
  await page.goto("/#/monitoreo");

  await expect(page.getByRole("heading", { level: 1, name: "Gemelo digital RAS" })).toBeVisible();
  await expect(page.getByTestId("connection-status")).toContainText("Conectado");
  await expect(page.getByRole("heading", { level: 2, name: "Estanque 1" })).toBeVisible();

  const readings = page.getByRole("list", { name: "Lecturas por variable" });
  await expect(readings.getByText("Sin dato").first()).toBeVisible();
  await expect(readings.getByText("No reconocida")).toBeVisible();

  await page.getByRole("button", { name: "Ver mensaje original de Oxígeno disuelto" }).click();
  const dialog = page.getByRole("dialog", { name: "Mensaje original" });
  await expect(dialog.locator("mark")).toContainText('"oxd": 6.4');
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.getByRole("radio", { name: "Datos de prueba" }).click();
  await expect(page.getByTestId("source-notice")).toContainText("Montería (2024)");
  await expect(page.getByRole("heading", { level: 2, name: /Oxígeno disuelto en el rango/ })).toBeVisible();
  await expect(page.locator("#time-series")).toContainText("2024");
  await noHorizontalOverflow(page);
});

test("ingesta: recorrido de los datos y cuarentena", async ({ page }) => {
  await page.goto("/#/monitoreo");
  await page.getByRole("link", { name: "Ingesta" }).click();
  await expect(page).toHaveURL(/#\/ingesta$/);

  const pipeline = page.getByRole("list", { name: "Recorrido de los datos" });
  await expect(pipeline).toContainText("En cuarentena");

  // Ninguna etiqueta de estado invade la columna vecina (pasaba con «Válido con observaciones»).
  await expect(page.getByText("Válido con observaciones")).toBeVisible();
  const overlaps = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[aria-label="Mensajes recientes"] li button')).filter((row) => {
      const cells = Array.from(row.children).map((c) => c.getBoundingClientRect());
      if (cells[0]!.top !== cells[1]!.top) return false; // en el celular las celdas se apilan
      const tag = row.children[1]!.firstElementChild!.getBoundingClientRect();
      return cells[0]!.right > cells[1]!.left || tag.right > cells[2]!.left;
    }).length,
  );
  expect(overlaps).toBe(0);

  await page.getByRole("radio", { name: /En cuarentena/ }).click();
  await expect(page.getByText("Falta la clave obligatoria «t_medida».")).toBeVisible();
  await page.getByRole("button", { name: /no es JSON válido/ }).click();
  await expect(page.getByRole("dialog", { name: "Mensaje original" })).toContainText("oxd=6.1;t_agua=27.9");
  await page.getByRole("button", { name: "Cerrar" }).click();
  await noHorizontalOverflow(page);
});
