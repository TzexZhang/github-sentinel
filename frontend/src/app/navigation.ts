import {
  FileSearchOutlined,
  FolderOpenOutlined,
  SettingOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import type { ComponentType } from "react";

export type NavigationItem = {
  path: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

/** Keeps desktop and mobile navigation aligned to one route contract. */
export const navigationItems: readonly NavigationItem[] = [
  { path: "/subscriptions", label: "订阅仓库", icon: UnorderedListOutlined },
  { path: "/reports", label: "报告中心", icon: FileSearchOutlined },
  {
    path: "/report-management",
    label: "报告管理",
    icon: FolderOpenOutlined,
  },
  { path: "/account", label: "账号设置", icon: SettingOutlined },
];
