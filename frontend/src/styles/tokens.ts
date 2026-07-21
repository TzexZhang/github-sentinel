import type { ConfigProviderProps } from "antd";

/** Defines the Sentinel Console palette shared by public and authenticated views. */
export const appTheme: NonNullable<ConfigProviderProps["theme"]> = {
  token: {
    colorPrimary: "#176b55",
    colorInfo: "#256c99",
    colorError: "#b23a3a",
    colorText: "#1f2933",
    colorTextSecondary: "#5d6b78",
    colorBgLayout: "#f3f5f7",
    colorBgContainer: "#ffffff",
    colorBorder: "#d6dde3",
    borderRadius: 5,
    borderRadiusLG: 8,
    fontFamily: 'Inter, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
};
