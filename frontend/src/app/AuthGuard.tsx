import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Spin } from "antd";
import { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";

import { ApiClientError } from "../api/client";
import { getCurrentUser } from "../features/auth/api";
import {
  clearAuthenticatedCache,
  CURRENT_USER_QUERY_KEY,
} from "./queryClient";

/** Gates account routes on the current cookie session. */
export function AuthGuard() {
  const client = useQueryClient();
  const currentUser = useQuery({
    queryKey: CURRENT_USER_QUERY_KEY,
    queryFn: getCurrentUser,
  });
  const isUnauthorized =
    currentUser.error instanceof ApiClientError &&
    currentUser.error.status === 401;

  useEffect(() => {
    if (isUnauthorized) {
      clearAuthenticatedCache(client);
    }
  }, [client, isUnauthorized]);

  if (currentUser.isPending) {
    return (
      <main className="app-page" aria-busy="true">
        <section className="app-page__content" aria-label="正在验证登录状态">
          <Spin description="正在验证登录状态" />
        </section>
      </main>
    );
  }

  if (isUnauthorized) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.isError) {
    return (
      <main className="app-page">
        <section className="app-page__content">
          <Alert
            type="error"
            showIcon
            message="无法验证登录状态"
            description={currentUser.error.message}
          />
        </section>
      </main>
    );
  }

  return <Outlet />;
}
