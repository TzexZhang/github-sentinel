import { HashRouter, Navigate, Route, Routes } from "react-router-dom";

import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { ReportCenterPage } from "../features/reports/ReportCenterPage";
import { SubscriptionsPage } from "../features/subscriptions/SubscriptionsPage";
import { AppShell } from "../components/AppShell";
import { AuthGuard } from "./AuthGuard";

type PlaceholderPageProps = {
  title: string;
  description: string;
};

/** Provides a stable content surface until each feature is migrated. */
function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <main className="feature-page">
      <header className="feature-page__header">
        <h1>{title}</h1>
      </header>
      <section className="feature-page__content" aria-label={`${title}内容`}>
        <p>{description}</p>
      </section>
    </main>
  );
}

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
            <Route path="/report-management" element={<PlaceholderPage title="报告管理" description="历史报告管理功能正在迁移。" />} />
            <Route path="/account" element={<PlaceholderPage title="账号设置" description="账户安全设置功能正在迁移。" />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/subscriptions" replace />} />
      </Routes>
    </HashRouter>
  );
}
