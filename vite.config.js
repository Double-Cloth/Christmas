import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

export default defineConfig({
  base: './',
  // 打包与审片会持续写入大文件，开发服务器只需跟踪网页与源码的变化。
  server: { watch: { ignored: ['**/output/**', '**/release/**'] } },
  build: {
    target: 'es2022',
    modulePreload: false,
    chunkSizeWarningLimit: 800,
    rolldownOptions: { output: { format: 'iife' } },
  },
  plugins: [{
    name: 'starfall-offline',
    apply: 'build',
    generateBundle(){
      this.emitFile({type:'asset',fileName:'licenses/MIT.txt',source:readFileSync('LICENSE')})
    },
    // 构建成单个普通脚本。双击本地 HTML 时无需跨源加载模块。
    transformIndexHtml(html) {
      return html
        .replace('<script type="module" crossorigin ', '<script defer ')
        .replace('<link rel="stylesheet" crossorigin ', '<link rel="stylesheet" ')
    },
  }],
})
