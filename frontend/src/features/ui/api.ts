import {
  api,
  ApiClientError,
  type ApiEnvelope,
  unwrapResponse,
} from "../../api/client";
import type { components } from "../../api/schema";

export type UiVersionUpdate = components["schemas"]["UiVersionUpdate"];
export type UiVersionRead = components["schemas"]["UiVersionRead"];
export type UiVersion = UiVersionUpdate["version"];

/** Rejects malformed envelopes before they can affect page navigation. */
function unwrapUiVersion(
  data: unknown,
  error: unknown,
  status: number,
): UiVersionRead {
  const envelope = (data ?? error) as ApiEnvelope<UiVersionRead> | undefined;
  if (
    envelope === undefined ||
    typeof envelope.code !== "number" ||
    typeof envelope.success !== "boolean"
  ) {
    throw new ApiClientError("界面版本切换失败。", status, "invalid_api_response");
  }
  return unwrapResponse(envelope);
}

/** Persists the selected UI in the server-managed HttpOnly cookie. */
export async function setUiVersion(
  update: UiVersionUpdate,
): Promise<UiVersionRead> {
  const { data, error, response } = await api.POST("/api/ui-version", {
    body: update,
  });
  return unwrapUiVersion(data, error, response.status);
}

/** Performs the required document navigation after the cookie is updated. */
export function replaceDashboard(): void {
  window.location.replace("/dashboard");
}
