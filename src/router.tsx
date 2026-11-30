import { createBrowserRouter, Navigate } from "react-router-dom";

import AppLayout from "./components/layouts/app-layout";

import ChatPage from "./features/chat/pages/ChatPage";
import AgentsPage from "./features/agents/pages/AgentsPage";
import ProvidersPage from "./features/providers/pages/ProvidersPage";
import ConnectorsPage from "./features/providers/pages/ConnectorsPage";\nimport CreateConnectorPage from "./features/providers/pages/CreateConnectorPage";
import McpPage from "./features/mcp/pages/McpPage";
import MemoryPage from "./features/memory/pages/MemoryPage";
import SettingsPage from "./features/settings/pages/SettingsPage";
import ProjectsPage from "./features/projects/pages/ProjectsPage";

function RootPage() {
  return <Navigate to="/chat" replace />;
}

function ApplicationLayout() {
  return <AppLayout />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootPage />,
  },
  {
    element: <ApplicationLayout />,
    children: [
      { path: "/chat", element: <ChatPage /> },
      { path: "/agents", element: <AgentsPage /> },
      { path: "/providers", element: <ProvidersPage /> },
      { path: "/connectors", element: <ConnectorsPage /> },\n      { path: "/connectors/create", element: <CreateConnectorPage /> },
      { path: "/mcp", element: <McpPage /> },
      { path: "/memory", element: <MemoryPage /> },
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "*", element: <Navigate to="/chat" replace /> },
    ],
  },
]);
