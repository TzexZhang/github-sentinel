import { CloseOutlined, MenuOutlined, SafetyCertificateOutlined } from "@ant-design/icons";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, Button, ConfigProvider, Drawer } from "antd";
import { useCallback, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";

import { navigationItems } from "../app/navigation";
import { CURRENT_USER_QUERY_KEY } from "../app/queryClient";
import type { CurrentUser } from "../features/auth/api";
import { appTheme } from "../styles/tokens";
import { UiVersionSwitch } from "./UiVersionSwitch";

/** Provides shared product navigation and account context for protected routes. */
export function AppShell() {
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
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

  const navigation = (
    <nav className="app-shell__navigation" aria-label="主导航">
      {navigationItems.map(({ path, label, icon: Icon }) => (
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
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <ConfigProvider theme={appTheme}>
      <div className="app-shell">
        <aside className="app-shell__sidebar">
          <div className="app-shell__brand">
            <SafetyCertificateOutlined />
            <span>GitHub Sentinel</span>
          </div>
          {navigation}
          <div className="app-shell__version">
            <UiVersionSwitch />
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
          {navigation}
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
            <span className="app-shell__section-title">
              {activeItem?.label ?? "GitHub Sentinel"}
            </span>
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
