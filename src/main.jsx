import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AppProvider } from './context/AppContext.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './index.css'
import App from './App.jsx'

const DEV_SW_RESET_KEY = 'gradlink-dev-sw-reset'

async function prepareAppRuntime() {
  if (!('serviceWorker' in navigator) || !import.meta.env.DEV) {
    return true
  }

  const registrations = await navigator.serviceWorker.getRegistrations()
  const hasController = Boolean(navigator.serviceWorker.controller)

  await Promise.all(registrations.map((registration) => registration.unregister()))

  if ('caches' in window) {
    const cacheKeys = await caches.keys()
    await Promise.all(cacheKeys.map((cacheKey) => caches.delete(cacheKey)))
  }

  if ((hasController || registrations.length > 0) && !sessionStorage.getItem(DEV_SW_RESET_KEY)) {
    sessionStorage.setItem(DEV_SW_RESET_KEY, '1')
    window.location.reload()
    return false
  }

  sessionStorage.removeItem(DEV_SW_RESET_KEY)
  return true
}

function renderApp() {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ErrorBoundary>
        <BrowserRouter>
          <AppProvider>
            <App />
          </AppProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </StrictMode>,
  )
}

prepareAppRuntime()
  .then((shouldRender) => {
    if (!shouldRender) {
      return
    }

    renderApp()

    if (!('serviceWorker' in navigator) || import.meta.env.DEV) {
      return
    }

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {
          console.log('Service Worker registered:', registration.scope)

          registration.onupdatefound = () => {
            const newWorker = registration.installing
            newWorker.onstatechange = () => {
              if (newWorker.state === 'activated') {
                console.log('New content available - refresh to update')
              }
            }
          }
        })
        .catch((error) => {
          console.log('Service Worker registration failed:', error)
        })
    })
  })
  .catch((error) => {
    console.error('App bootstrap failed:', error)
    renderApp()
  })
