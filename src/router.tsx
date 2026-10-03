
import { createBrowserRouter, Navigate } from "react-router-dom"

import AppLayout from "./components/layouts/app-layout"

import ChatPage from "./features/chat/pages/ChatPage"
import AgentsPage from "./features/agents/pages/AgentsPage"
import ProvidersPage from "./features/providers/pages/ProvidersPage"
import McpPage from "./features/mcp/pages/McpPage"
import MemoryPage from "./features/memory/pages/MemoryPage"
import SettingsPage from "./features/settings/pages/SettingsPage"

// =====================================================
// ROOT REDIRECT
// =====================================================

function RootPage() {
  return <Navigate to="/chat" replace />
}

// =====================================================
// APPLICATION LAYOUT
// =====================================================

function ApplicationLayout() {
  return <AppLayout />
}

// =====================================================
// ROUTER
// =====================================================

export const router = createBrowserRouter([
  // ===================================================
  // ROOT
  // ===================================================

  {
    path: "/",
    element: <RootPage />,
  },

  // ===================================================
  // APPLICATION
  // ===================================================

  {
    element: <ApplicationLayout />,
    children: [
      // -----------------------------------------------
      // CHAT
      // -----------------------------------------------

      {
        path: "/chat",
        element: <ChatPage />,
      },

      // -----------------------------------------------
      // AGENTS
      // -----------------------------------------------

      {
        path: "/agents",
        element: <AgentsPage />,
      },

      // -----------------------------------------------
      // PROVIDERS
      // -----------------------------------------------

      {
        path: "/providers",
        element: <ProvidersPage />,
      },

      // -----------------------------------------------
      // MCP
      // -----------------------------------------------

      {
        path: "/mcp",
        element: <McpPage />,
      },

      // -----------------------------------------------
      // MEMORY
      // -----------------------------------------------

      {
        path: "/memory",
        element: <MemoryPage />,
      },

      // -----------------------------------------------
      // SETTINGS
      // -----------------------------------------------

      {
        path: "/settings",
        element: <SettingsPage />,
      },

      // -----------------------------------------------
      // FALLBACK
      // -----------------------------------------------

      {
        path: "*",
        element: <Navigate to="/chat" replace />,
      },
    ],
  },
])
