import type { QueryClient } from "@tanstack/react-query";

import {
  api,
  ApiClientError,
  type ApiEnvelope,
  unwrapResponse,
} from "../../api/client";
import type { components } from "../../api/schema";
import { clearAuthenticatedCache } from "../../app/queryClient";

export type CurrentUser = components["schemas"]["UserRead"];
export type LoginCredentials = components["schemas"]["LoginRequest"];
export type RegistrationDetails = components["schemas"]["RegisterRequest"];
export type ChangePasswordDetails = components["schemas"]["ChangePasswordRequest"];

/** Normalizes generated success and runtime error responses into one contract. */
function unwrapApiResult<T>(
  data: unknown,
  error: unknown,
  status: number,
): T {
  const envelope = (data ?? error) as ApiEnvelope<T> | undefined;
  if (
    envelope === undefined ||
    typeof envelope.code !== "number" ||
    typeof envelope.success !== "boolean"
  ) {
    throw new ApiClientError("请求失败。", status, "invalid_api_response");
  }
  return unwrapResponse(envelope);
}

/** Fetches the cookie-authenticated user without retaining credentials in JS. */
export async function getCurrentUser(): Promise<CurrentUser> {
  const { data, error, response } = await api.GET("/api/auth/me");
  return unwrapApiResult<CurrentUser>(data, error, response.status);
}

/** Starts a cookie session; the password is sent only in the request body. */
export async function login(
  credentials: LoginCredentials,
): Promise<CurrentUser> {
  const { data, error, response } = await api.POST("/api/auth/login", {
    body: credentials,
  });
  return unwrapApiResult<CurrentUser>(data, error, response.status);
}

/** Creates an account while preserving the backend validation contract. */
export async function register(
  details: RegistrationDetails,
): Promise<CurrentUser> {
  const { data, error, response } = await api.POST("/api/auth/register", {
    body: details,
  });
  return unwrapApiResult<CurrentUser>(data, error, response.status);
}

/** Changes the active user's password without exposing session or hash data. */
export async function changePassword(details: ChangePasswordDetails): Promise<void> {
  const { data, error, response } = await api.POST("/api/auth/change-password", {
    body: details,
  });
  unwrapApiResult<null>(data, error, response.status);
}

/** Revokes the server session and always removes local account-scoped state. */
export async function logout(client: QueryClient): Promise<void> {
  try {
    const { data, error, response } = await api.POST("/api/auth/logout");
    unwrapApiResult<null>(data, error, response.status);
  } finally {
    clearAuthenticatedCache(client);
  }
}
