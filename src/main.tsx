import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App.tsx'
import { boot } from './lib/db.ts'
import { RemoteApp } from './screens/Remote.tsx'

const room = new URLSearchParams(location.search).get('remote')
if (!room) void boot()
createRoot(document.getElementById('root')!).render(<StrictMode>{room ? <RemoteApp room={room} /> : <App />}</StrictMode>)
