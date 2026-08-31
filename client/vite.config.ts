/**
 * Vite 前端构建配置。
 * 结构：启用 React 插件；开发环境使用根路径，生产环境使用站点的子目录部署路径。
 */
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/games/dots_and_boxes/' : '/',
  plugins: [react()],
}))
