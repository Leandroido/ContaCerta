/**
 * Ponto de entrada da aplicação ContaCerta.
 * Registra os capturadores globais de erro, inicializa a verificação de novas builds
 * e monta a árvore React principal no elemento `#root`.
 */
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initAppBuildUpdater } from '@/src/services/appUpdateService';
import { installGlobalErrorHandlers } from '@/src/services/errorLogService';

installGlobalErrorHandlers();
initAppBuildUpdater();

createRoot(document.getElementById('root')!).render(<App />);
