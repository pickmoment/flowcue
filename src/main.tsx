import { createRoot } from 'react-dom/client'
import { localVoices } from './core/speech/speech'
import './app/styles/base.css'
import './shared/ui.css'
import './shared/modal.css'
import './app/styles/shell.css'
import { App } from './app/App'

localVoices()
createRoot(document.getElementById('root')!).render(<App />)
