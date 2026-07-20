import { describe, expect, it } from "vitest";

import { ApiClientError, unwrapResponse } from "./client";

describe("unwrapResponse", () => {
  it("returns data from a successful response", () => {
    expect(
      unwrapResponse({ code: 200, data: { id: 1 }, success: true }),
    ).toEqual({ id: 1 });
  });

  it("throws a structured API error without internal response details", () => {
    const invoke = () =>
      unwrapResponse({
        code: 409,
        data: {
          message: "用户名已存在。",
          error_code: "username_conflict",
        },
        success: false,
      });

    expect(invoke).toThrowError(ApiClientError);

    try {
      invoke();
    } catch (error) {
      expect(error).toMatchObject({
        name: "ApiClientError",
        message: "用户名已存在。",
        status: 409,
        errorCode: "username_conflict",
      });
    }
  });

  it("keeps unauthorized responses identifiable by status", () => {
    expect(() =>
      unwrapResponse({
        code: 401,
        data: {
          message: "请先登录。",
          error_code: "authentication_required",
        },
        success: false,
      }),
    ).toThrowError(
      expect.objectContaining({
        status: 401,
        errorCode: "authentication_required",
      }),
    );
  });
});
