import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

// Điểm bắt đầu của React. Gắn App vào root trong index.html.
createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
)
