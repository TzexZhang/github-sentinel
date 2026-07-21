import { HashRouter, Navigate, Route, Routes } from "react-router-dom";

import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { AccountPage } from "../features/auth/AccountPage";
import { ReportCenterPage } from "../features/reports/ReportCenterPage";
import { ReportManagementPage } from "../features/reports/ReportManagementPage";
import { SubscriptionsPage } from "../features/subscriptions/SubscriptionsPage";
import { AppShell } from "../components/AppShell";
import { AuthGuard } from "./AuthGuard";

/** Declares the initial hash routes without coupling them to server URL rewrites. */
export function App() {
  return (
    <HashRouter>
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
    </HashRouter>
  );
}
