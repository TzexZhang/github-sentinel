import { SwapOutlined } from "@ant-design/icons";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Dropdown, Segmented, Tooltip, type MenuProps } from "antd";
import { useCallback } from "react";

import { ApiClientError } from "../api/client";
import {
  replaceDashboard,
  setUiVersion,
  type UiVersion,
} from "../features/ui/api";

const VERSION_OPTIONS: Array<{ label: string; value: UiVersion }> = [
  { label: "React 版", value: "react" },
  { label: "Gradio 版", value: "gradio" },
];

type UiVersionSwitchProps = {
  compact?: boolean;
};

/** Persists a UI choice before transferring control to the server dashboard. */
export function UiVersionSwitch({ compact = false }: UiVersionSwitchProps) {
  const versionMutation = useMutation({
    mutationFn: (version: UiVersion) => setUiVersion({ version }),
    onSuccess: replaceDashboard,
  });
  const handleVersionChange = useCallback(
    (version: UiVersion) => versionMutation.mutate(version),
    [versionMutation],
  );
  const errorMessage =
    versionMutation.error instanceof ApiClientError
      ? versionMutation.error.message
      : versionMutation.isError
        ? "界面版本切换失败，请稍后重试。"
        : null;
  const menuItems: MenuProps["items"] = VERSION_OPTIONS.map((option) => ({
    key: option.value,
    label: option.label,
    disabled: option.value === "react",
  }));
  const handleMenuClick: MenuProps["onClick"] = ({ key }) => {
    handleVersionChange(key as UiVersion);
  };

  if (compact) {
    return (
      <div className="ui-version-switch ui-version-switch--compact">
        <Dropdown
          menu={{ items: menuItems, onClick: handleMenuClick }}
          placement="topLeft"
          trigger={["click"]}
          disabled={versionMutation.isPending}
        >
          <Tooltip title="切换界面版本" placement="right">
            <Button
              type="text"
              icon={<SwapOutlined />}
              aria-label="切换界面版本"
              loading={versionMutation.isPending}
            />
          </Tooltip>
        </Dropdown>
        {errorMessage ? <Alert type="error" showIcon title={errorMessage} /> : null}
      </div>
    );
  }

  return (
    <div className="ui-version-switch">
      <Segmented<UiVersion>
        aria-label="界面版本"
        options={VERSION_OPTIONS}
        defaultValue="react"
        disabled={versionMutation.isPending}
        onChange={handleVersionChange}
      />
      {errorMessage ? (
        <Alert type="error" showIcon title={errorMessage} />
      ) : null}
    </div>
  );
}
