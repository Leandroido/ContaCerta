/**
 * Ponto de entrada da aplicação ContaCerta.
 * Registra os capturadores globais de erro, inicializa a verificação de novas builds
 * e monta a árvore React principal no elemento `#root`.
 */
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initAppBuildUpdater} from './lib/appUpdate';
import {installGlobalErrorHandlers} from './lib/errorLog';

// Instala ouvintes globais para exceções não tratadas e promessas rejeitadas.
installGlobalErrorHandlers();
// Monitora atualizações publicadas do aplicativo sem recarregar a página indevidamente.
initAppBuildUpdater();

createRoot(document.getElementById('root')!).render(<App />);

