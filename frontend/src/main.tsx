import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

// Apply the saved theme before the first paint (index.html does the same, this is a safety net)
try { if (localStorage.getItem('uniserve-theme') === 'dark') document.documentElement.classList.add('dark') } catch { /* ignore */ }

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
