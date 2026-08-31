/**
 * 浏览器渲染入口。
 * 结构：加载基础样式，把唯一的 App 根组件挂载到 index.html 的 #root，并在开发期启用 StrictMode。
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/base.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
