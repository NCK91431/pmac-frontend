import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import VueI18nPlugin from '@intlify/unplugin-vue-i18n/vite'

export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    // 在构建期把语言包编译成消息 AST，运行时不再用 new Function 编译消息
    // （vue-i18n 默认的运行时编译依赖 eval，会被严格 CSP 的 script-src 'self' 拦截）
    VueI18nPlugin({
      include: [fileURLToPath(new URL('./src/locales/**/*.json', import.meta.url))],
      jitCompilation: true,
      // 语言包里有带 HTML 标签的文案（如 <span class='bold'>），允许其参与预编译
      strictMessage: false,
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // 使用仅运行时版本，彻底排除消息编译器（CSP 要求无 unsafe-eval）
      'vue-i18n': 'vue-i18n/dist/vue-i18n.runtime.esm-bundler.js'
    },
  },
  define: {
    // 语言包已在构建期编译成 AST，运行时按 AST 求值（不走 eval）。
    // AST 求值路径由 __INTLIFY_JIT_COMPILATION__ 控制，必须为 true；
    // 同时用 DROP 关掉字符串消息的运行时编译，避免任何 eval 分支被触发。
    __INTLIFY_JIT_COMPILATION__: true,
    __INTLIFY_DROP_MESSAGE_COMPILER__: true,
  },
  build: {
    rollupOptions: {
      output: {
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames: 'assets/[ext]/[name]-[hash].[ext]'
      }
    },
    manifest: true
  }
})
