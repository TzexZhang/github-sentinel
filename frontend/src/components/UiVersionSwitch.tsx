import { useMutation } from "@tanstack/react-query";
import { Alert, Segmented } from "antd";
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

/** Persists a UI choice before transferring control to the server dashboard. */
export function UiVersionSwitch() {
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
        <Alert type="error" showIcon message={errorMessage} />
      ) : null}
    </div>
  );
}
