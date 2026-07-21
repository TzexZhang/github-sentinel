import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Spin } from "antd";
import { lazy, Suspense } from "react";

import { AppShell } from "../components/AppShell";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { AuthGuard } from "./AuthGuard";

const AccountPage = lazy(() =>
  import("../features/auth/AccountPage").then((module) => ({ default: module.AccountPage })),
);
const SubscriptionsPage = lazy(() =>
  import("../features/subscriptions/SubscriptionsPage").then((module) => ({
    default: module.SubscriptionsPage,
  })),
);
const ReportCenterPage = lazy(() =>
  import("../features/reports/ReportCenterPage").then((module) => ({
    default: module.ReportCenterPage,
  })),
);
const ReportManagementPage = lazy(() =>
  import("../features/reports/ReportManagementPage").then((module) => ({
    default: module.ReportManagementPage,
  })),
);

function RouteLoading() {
  return (
    <div className="app-route-loading" aria-label="正在加载页面" aria-busy="true">
      <Spin size="large" description="正在加载页面" />
    </div>
  );
}

/** Declares clean dashboard URLs beneath the Nginx-backed `/dashboard` base path. */
export function App() {
  return (
    <BrowserRouter basename="/dashboard">
      <Suspense fallback={<RouteLoading />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<AuthGuard />}>
            <Route element={<AppShell />}>
              <Route path="/subscriptions" element={<SubscriptionsPage />} />
              <Route path="/reports" element={<ReportCenterPage />} />
              <Route path="/report-management" element={<ReportManagementPage />} />
              <Route path="/account" element={<AccountPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/subscriptions" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
