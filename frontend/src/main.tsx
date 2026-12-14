import './tokens/index.css'
import './design/base.css'
import './design/components.css'
import './design/ux-v2.css'
import './styles.css'
import './v5.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
