import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { installIosViewportFix } from './iosViewportFix'
import './theme.css'

// Before first paint, so the shell is laid out at the corrected height.
installIosViewportFix()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
