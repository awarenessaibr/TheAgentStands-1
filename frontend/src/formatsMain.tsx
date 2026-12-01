import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './studio.css'
import './formats.css'
import FormatsApp from './FormatsApp.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FormatsApp />
  </StrictMode>,
)
