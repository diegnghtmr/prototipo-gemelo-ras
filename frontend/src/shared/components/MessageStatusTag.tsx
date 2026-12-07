import { CircleCheck, OctagonAlert, TriangleAlert } from "lucide-react";
import { MESSAGE_STATUS, type RawMessage } from "@/shared/api/schemas";
import { StatusTag } from "./StatusTag";

/**
 * Estado de un mensaje. Un mensaje válido puede traer observaciones (por ejemplo, un valor
 * no numérico descartado): se guardó, pero no entero, y eso se dice.
 */
export function MessageStatusTag({ message }: { message: Pick<RawMessage, "status" | "error"> }) {
  if (message.status === MESSAGE_STATUS.QUARANTINE) {
    return (
      <StatusTag tone="fault" icon={OctagonAlert}>
        En cuarentena
      </StatusTag>
    );
  }
  if (message.error) {
    return (
      <StatusTag tone="delay" icon={TriangleAlert}>
        Válido con observaciones
      </StatusTag>
    );
  }
  return (
    <StatusTag tone="ok" icon={CircleCheck}>
      Válido
    </StatusTag>
  );
}
