import { createBrowserRouter, Navigate } from "react-router-dom"
import AppLayout from "./components/layouts/app-layout"
import ChatPage from "./features/chat/pages/ChatPage"
import AgentsPage from "./features/agents/pages/AgentsPage"
import ProvidersPage from "./features/providers/pages/ProvidersPage"
import ConnectorsPage from "./features/providers/pages/ConnectorsPage"
import McpPage from "./features/mcp/pages/McpPage"
import MemoryPage from "./features/memory/pages/MemoryPage"
import SettingsPage from "./features/settings/pages/SettingsPage"
import ProjectsPage from "./features/projects/pages/ProjectsPage"
import ToolsPage from "./features/tools/pages/ToolsPage"
import { HelpScreen } from "./pages/HelpScreen"
function RootPage() {
  return <Navigate to="/chat" replace />
}
function ApplicationLayout() {
  return <AppLayout />
}
export const router = createBrowserRouter([
  { path: "/", element: <RootPage /> },
  {
    element: <ApplicationLayout />,
    children: [
      { path: "/chat", element: <ChatPage /> },
      { path: "/chat/:conversationId", element: <ChatPage /> },
      { path: "/agents", element: <AgentsPage /> },
      { path: "/providers", element: <ProvidersPage /> },
      { path: "/connectors", element: <ConnectorsPage /> },
      { path: "/mcp", element: <McpPage /> },
      { path: "/memory", element: <MemoryPage /> },
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/tools", element: <ToolsPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "/help", element: <HelpScreen /> },
      { path: "*", element: <Navigate to="/chat" replace /> },
    ],
  },
])
