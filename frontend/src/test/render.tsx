import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";

/** Creates isolated query state so feature tests cannot leak cached user data. */
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

/** Renders UI with the same server-state and design providers used by the app. */
export function renderWithProviders(ui: ReactElement) {
  const queryClient = createTestQueryClient();
  return {
    queryClient,
    user: userEvent.setup(),
    ...render(
      <ConfigProvider>
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
      </ConfigProvider>,
    ),
  };
}
