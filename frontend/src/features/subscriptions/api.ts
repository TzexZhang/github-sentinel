import {
  api,
  ApiClientError,
  type ApiEnvelope,
  unwrapResponse,
} from "../../api/client";
import type { components } from "../../api/schema";

export type Subscription = components["schemas"]["SubscriptionRead"];
export type SubscriptionCreate = components["schemas"]["SubscriptionCreate"];
export type SubscriptionUpdate = components["schemas"]["SubscriptionUpdate"];

/** Normalizes generated subscription responses into the shared UI error contract. */
function unwrapApiResult<T>(data: unknown, error: unknown, status: number): T {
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

/** Lists subscriptions visible to the authenticated user. */
export async function listSubscriptions(): Promise<Subscription[]> {
  const { data, error, response } = await api.GET("/api/subscriptions");
  return unwrapApiResult<Subscription[]>(data, error, response.status);
}

/** Creates a subscription from the exact generated request contract. */
export async function createSubscription(
  payload: SubscriptionCreate,
): Promise<Subscription> {
  const { data, error, response } = await api.POST("/api/subscriptions", {
    body: payload,
  });
  return unwrapApiResult<Subscription>(data, error, response.status);
}

/** Updates only mutable scheduling and notification fields. */
export async function updateSubscription(
  subscriptionId: number,
  payload: SubscriptionUpdate,
): Promise<Subscription> {
  const { data, error, response } = await api.PATCH(
    "/api/subscriptions/{subscription_id}",
    { params: { path: { subscription_id: subscriptionId } }, body: payload },
  );
  return unwrapApiResult<Subscription>(data, error, response.status);
}

/** Deletes one authenticated user's subscription by its numeric identifier. */
export async function deleteSubscription(subscriptionId: number): Promise<void> {
  const { data, error, response } = await api.DELETE(
    "/api/subscriptions/{subscription_id}",
    { params: { path: { subscription_id: subscriptionId } } },
  );
  unwrapApiResult<null>(data, error, response.status);
}
