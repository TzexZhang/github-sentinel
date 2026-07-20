import createClient from "openapi-fetch";

import type { paths } from "./schema";

export type ErrorData = {
  message: string;
  error_code: string;
};

export type ApiEnvelope<T> = {
  code: number;
  data: T | ErrorData | null;
  success: boolean;
};

/** Carries only the stable public error contract needed by UI callers. */
export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errorCode: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

/** Prevents malformed server errors from leaking unknown response details. */
function isErrorData(value: unknown): value is ErrorData {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.message === "string" &&
    typeof candidate.error_code === "string"
  );
}

/** Extracts successful data or converts the API envelope into a named error. */
export function unwrapResponse<T>(response: ApiEnvelope<T>): T {
  if (response.success) {
    return response.data as T;
  }

  const error = isErrorData(response.data)
    ? response.data
    : { message: "请求失败。", error_code: "unknown_error" };
  throw new ApiClientError(error.message, response.code, error.error_code);
}

/** Uses schema paths verbatim so requests retain their complete `/api/...` URLs. */
export const api = createClient<paths>({ baseUrl: "" });
