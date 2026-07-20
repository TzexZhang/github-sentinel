import { HashRouter, Navigate, Route, Routes } from "react-router-dom";

import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { AuthGuard } from "./AuthGuard";

type PlaceholderPageProps = {
  title: string;
  description: string;
};

/** Provides a stable operational page frame until each feature is migrated. */
function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <main className="app-page">
      <header className="app-page__header">
        <span className="app-page__product">GitHub Sentinel</span>
        <h1>{title}</h1>
      </header>
      <section className="app-page__content" aria-label={`${title}内容`}>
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
          <Route path="/subscriptions" element={<PlaceholderPage title="订阅仓库" description="仓库订阅功能正在迁移。" />} />
          <Route path="/reports" element={<PlaceholderPage title="报告中心" description="报告生成与预览功能正在迁移。" />} />
          <Route path="/report-management" element={<PlaceholderPage title="报告管理" description="历史报告管理功能正在迁移。" />} />
          <Route path="/account" element={<PlaceholderPage title="账号设置" description="账号安全设置功能正在迁移。" />} />
        </Route>
        <Route path="*" element={<Navigate to="/subscriptions" replace />} />
      </Routes>
    </HashRouter>
  );
}
