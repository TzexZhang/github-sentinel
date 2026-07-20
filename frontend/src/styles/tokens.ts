import type { ConfigProviderProps } from "antd";

/** Defines the restrained operational palette shared by the authenticated shell. */
export const appTheme: NonNullable<ConfigProviderProps["theme"]> = {
  token: {
    colorPrimary: "#23735b",
    colorInfo: "#2f6f9f",
    colorError: "#b84040",
    colorText: "#202a34",
    colorTextSecondary: "#63717f",
    colorBgLayout: "#f2f4f6",
    colorBgContainer: "#ffffff",
    colorBorder: "#d8dee4",
    borderRadius: 6,
    borderRadiusLG: 8,
    fontFamily: 'Inter, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
};
