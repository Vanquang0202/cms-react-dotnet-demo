import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CategoryPage } from './pages/CategoryPage'
import './styles.css'

// Điểm bắt đầu của React. Gắn CategoryPage vào root trong index.html.
createRoot(document.getElementById('root')!).render(
  <StrictMode><CategoryPage /></StrictMode>,
)
