import { createBrowserRouter, Navigate } from "react-router-dom";
import AppLayout from "./components/layouts/app-layout";
import ChatPage from "./features/chat/pages/ChatPage";
import AgentsPage from "./features/agents/pages/AgentsPage";
import AgentDetailPage from "./features/agents/pages/AgentDetailPage";
import SubAgentsPage from "./features/agents/pages/SubAgentsPage";
import ProvidersPage from "./features/providers/pages/ProvidersPage";
import ConnectorsPage from "./features/providers/pages/ConnectorsPage";
import ConnectorDetailPage from "./features/catalog/pages/ConnectorDetailPage";
import SubAgentDetailPage from "./features/catalog/pages/SubAgentDetailPage";
import ModelsPage from "./features/models/pages/ModelsPage";
import ModelProfileDetailPage from "./features/models/pages/ModelProfileDetailPage";
import McpPage from "./features/mcp/pages/McpPage";
import MemoryPage from "./features/memory/pages/MemoryPage";
import SettingsPage from "./features/settings/pages/SettingsPage";
import LocalDataPage from "./features/storage/pages/LocalDataPage";
import ProjectsPage from "./features/projects/pages/ProjectsPage";
import ToolsPage from "./features/tools/pages/ToolsPage";
import ToolDetailPage from "./features/tools/pages/ToolDetailPage";
import AuthPage from "./features/auth/pages/AuthPage";
import { RequireAuth } from "./providers/RequireAuth";
import { useAuth } from "./features/auth/hooks/AuthProvider";

function RootPage() {
  const { isAuthenticated, isLoading, isInitialized } = useAuth();
  if (isLoading || !isInitialized) return <main className="flex min-h-svh items-center justify-center"><p className="text-sm text-muted-foreground">Loading ImRabo…</p></main>;
  return <Navigate to={isAuthenticated ? "/chat" : "/login"} replace />;
}
export const router = createBrowserRouter([
  { path: "/", element: <RootPage /> },
  { path: "/login", element: <AuthPage /> },
  { path: "/register", element: <AuthPage /> },
  { path: "/verify-email", element: <AuthPage /> },
  { path: "/forgot-password", element: <AuthPage /> },
  { path: "/reset-password", element: <AuthPage /> },
  {
    element: <RequireAuth />,
    children: [{
      element: <AppLayout />,
      children: [
        { path: "/chat", element: <ChatPage /> },
        { path: "/chat/:conversationId", element: <ChatPage /> },
        { path: "/agents", element: <AgentsPage /> },
        { path: "/agents/new", element: <AgentDetailPage /> },
        { path: "/agents/:agentId", element: <AgentDetailPage /> },
        { path: "/sub-agents", element: <SubAgentsPage /> },
        { path: "/sub-agents/:catalogId", element: <SubAgentDetailPage /> },
        { path: "/models", element: <ModelsPage /> },
        { path: "/models/new", element: <ModelProfileDetailPage /> },
        { path: "/models/:modelId", element: <ModelProfileDetailPage /> },
        { path: "/providers", element: <ProvidersPage /> },
        { path: "/connectors", element: <ConnectorsPage /> },
        { path: "/connectors/:connectorId", element: <ConnectorDetailPage /> },
        { path: "/mcp", element: <McpPage /> },
        { path: "/memory", element: <MemoryPage /> },
        { path: "/projects", element: <ProjectsPage /> },
        { path: "/tools", element: <ToolsPage /> },
        { path: "/tools/:toolId", element: <ToolDetailPage /> },
        { path: "/settings", element: <SettingsPage /> },
        { path: "/local-data", element: <LocalDataPage /> },
      ],
    }],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
