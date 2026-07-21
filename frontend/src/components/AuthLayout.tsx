import { SafetyCertificateOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

type AuthLayoutProps = {
  title: string;
  alternateText: string;
  alternateLinkText: string;
  alternateTo: string;
  children: ReactNode;
};

/** Frames public account forms in one centered, keyboard-ordered workspace. */
export function AuthLayout({
  title,
  alternateText,
  alternateLinkText,
  alternateTo,
  children,
}: AuthLayoutProps) {
  return (
    <main className="auth-page">
      <div className="auth-page__brand" aria-label="GitHub Sentinel">
        <SafetyCertificateOutlined />
        <span>GitHub Sentinel</span>
      </div>
      <section className="auth-panel" aria-label={`${title}账号`}>
        <header className="auth-panel__header">
          <span>账户访问</span>
          <h1>{title}</h1>
        </header>
        <div className="auth-panel__body">{children}</div>
        <footer className="auth-panel__alternate">
          <span>{alternateText}</span>
          <Link to={alternateTo}>{alternateLinkText}</Link>
        </footer>
      </section>
    </main>
  );
}
