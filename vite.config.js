import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    modulePreload: false,
    chunkSizeWarningLimit: 800,
    rolldownOptions: { output: { format: 'iife' } },
  },
  plugins: [{
    name: 'starfall-offline',
    apply: 'build',
    // 构建成单个普通脚本。双击本地 HTML 时无需跨源加载模块。
    transformIndexHtml(html) {
      return html
        .replace('<script type="module" crossorigin ', '<script defer ')
        .replace('<link rel="stylesheet" crossorigin ', '<link rel="stylesheet" ')
    },
  }],
})
