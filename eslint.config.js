import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
  globalIgnores(["dist"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Existing UI modules co-locate component helpers and context hooks.
      // Keep these visible as warnings while the modules are incrementally split.
      "react-refresh/only-export-components": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "warn",
      // Enforce the Axios-only HTTP policy across renderer code.
      "no-restricted-globals": ["error", { name: "fetch", message: "Use the shared Axios transport. Direct fetch is not permitted." }],
      "no-restricted-properties": ["error",
        { object: "window", property: "fetch", message: "Use Axios for HTTP requests." },
        { object: "XMLHttpRequest", property: "open", message: "Use Axios for HTTP requests." },
      ],
      "no-restricted-imports": ["error", {
        paths: [{ name: "node-fetch", message: "Use Axios for HTTP requests." }],
      }],
    },
  },
])
