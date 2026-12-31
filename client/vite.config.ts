import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { brand } from "./brand.ts"

export default defineConfig({
  plugins: [react(), tailwindcss(), brand("Analytics")],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
