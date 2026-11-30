// Public entry point of app-shell: wires panes, toolbar, file browser, details panel, banners and
// keyboard shortcuts to the session and the server API.
export { App, type AppProps } from "./App.tsx";
export { httpClient, ApiError, type ApiClient } from "./api-client.ts";
