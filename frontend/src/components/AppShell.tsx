import {
  CloseOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, Button, ConfigProvider, Drawer, Tooltip } from "antd";
import { useCallback, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";

import { navigationItems } from "../app/navigation";
import { CURRENT_USER_QUERY_KEY } from "../app/queryClient";
import type { CurrentUser } from "../features/auth/api";
import { appTheme } from "../styles/tokens";
import { UiVersionSwitch } from "./UiVersionSwitch";

const SIDEBAR_COLLAPSED_KEY = "github_sentinel_sidebar_collapsed";

function loadSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
}

/** Provides shared product navigation and account context for protected routes. */
export function AppShell() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(loadSidebarCollapsed);
  const location = useLocation();
  const queryClient = useQueryClient();
  const currentUser = queryClient.getQueryData<CurrentUser>(
    CURRENT_USER_QUERY_KEY,
  );
  const activeItem = navigationItems.find(
    ({ path }) => path === location.pathname,
  );
  const displayName = currentUser?.display_name || currentUser?.username || "账户";

  const openMobileNavigation = useCallback(() => {
    setMobileNavigationOpen(true);
  }, []);
  const closeMobileNavigation = useCallback(() => {
    setMobileNavigationOpen(false);
  }, []);
  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // The shell still works when browser storage is unavailable.
      }
      return next;
    });
  }, []);

  const renderNavigation = (compact: boolean) => (
    <nav className="app-shell__navigation" aria-label="主导航">
      {navigationItems.map(({ path, label, icon: Icon }) => {
        const link = (
          <NavLink
            className={({ isActive }) =>
              `app-shell__nav-link${isActive ? " app-shell__nav-link--active" : ""}`
            }
            key={path}
            to={path}
            aria-label={label}
            onClick={closeMobileNavigation}
          >
            <Icon className="app-shell__nav-icon" />
            <span className="app-shell__nav-label">{label}</span>
          </NavLink>
        );
        return compact ? (
          <Tooltip key={path} title={label} placement="right">
            {link}
          </Tooltip>
        ) : link;
      })}
    </nav>
  );

  return (
    <ConfigProvider theme={appTheme}>
      <div className={`app-shell${sidebarCollapsed ? " app-shell--collapsed" : ""}`}>
        <aside className="app-shell__sidebar" aria-label="桌面主导航">
          <div className="app-shell__brand">
            <div className="app-shell__brand-mark">
              <SafetyCertificateOutlined />
              <span>GitHub Sentinel</span>
            </div>
            <Tooltip title={sidebarCollapsed ? "展开主导航" : "收起主导航"} placement="right">
              <Button
                className="app-shell__collapse-button"
                type="text"
                icon={sidebarCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                aria-label={sidebarCollapsed ? "展开主导航" : "收起主导航"}
                onClick={toggleSidebar}
              />
            </Tooltip>
          </div>
          {renderNavigation(sidebarCollapsed)}
          <div className="app-shell__version">
            <UiVersionSwitch compact={sidebarCollapsed} />
          </div>
        </aside>

        <Drawer
          className="app-shell__drawer"
          placement="left"
          size={280}
          title="GitHub Sentinel"
          closable={false}
          extra={
            <Button
              type="text"
              icon={<CloseOutlined />}
              aria-label="关闭主导航"
              onClick={closeMobileNavigation}
            />
          }
          open={mobileNavigationOpen}
          onClose={closeMobileNavigation}
        >
          {renderNavigation(false)}
          <div className="app-shell__version">
            <UiVersionSwitch />
          </div>
        </Drawer>

        <div className="app-shell__workspace">
          <header className="app-shell__topbar">
            <Button
              className="app-shell__menu-button"
              type="text"
              icon={<MenuOutlined />}
              aria-label="打开主导航"
              onClick={openMobileNavigation}
            />
            <div className="app-shell__context" aria-label="当前模块">
              <span>工作台</span>
              <span aria-hidden="true">/</span>
              <strong>{activeItem?.label ?? "GitHub Sentinel"}</strong>
            </div>
            <div className="app-shell__user" aria-label={`当前用户：${displayName}`}>
              <Avatar size={30}>{displayName.slice(0, 1).toUpperCase()}</Avatar>
              <span>{displayName}</span>
            </div>
          </header>
          <div className="app-shell__content">
            <Outlet />
          </div>
        </div>
      </div>
    </ConfigProvider>
  );
}
