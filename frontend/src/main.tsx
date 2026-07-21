import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";

import { App } from "./app/App";
import { queryClient } from "./app/queryClient";
import "./styles/global.css";
import { appTheme } from "./styles/tokens";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Dashboard root element was not found");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ConfigProvider theme={appTheme}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ConfigProvider>
  </React.StrictMode>,
);
