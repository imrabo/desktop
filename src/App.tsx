import { RouterProvider } from "react-router-dom"
import { router } from "./router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
// import AppProviders from "./providers/AppProviders"

export default function App() {
  const queryClient = new QueryClient()
  return (
    // <AppProviders>0
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      </QueryClientProvider>
    // </AppProviders>
  )
}
