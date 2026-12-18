import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { wirePractice } from './practice/wiring'
import { Root } from './Root'

wirePractice()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
