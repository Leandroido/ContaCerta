import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initAppBuildUpdater} from './lib/appUpdate';
import {installGlobalErrorHandlers} from './lib/errorLog';

installGlobalErrorHandlers();
initAppBuildUpdater();

createRoot(document.getElementById('root')!).render(<App />);

