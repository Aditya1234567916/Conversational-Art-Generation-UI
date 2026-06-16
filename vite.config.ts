import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

// Rename this function to your project name
function myProjectAssetResolver() {  // 
  return {
    name: 'my-project-asset-resolver',  // Changed plugin name
    resolveId(id) {
      // Change the prefix to your project name
      if (id.startsWith('myproject:asset/')) {  
        const filename = id.replace('myproject:asset/', '')  // Changed prefix
        return path.resolve(__dirname, 'src/assets', filename)
      }
    },
  }
}

export default defineConfig({
  plugins: [
    myProjectAssetResolver(),  // Changed function name
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
})