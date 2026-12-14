import React from 'react';
import ReactDOM from 'react-dom/client';
// Типографика PAIT Lab (Brutalist / Raw):
// Unbounded Variable — дисплейный шрифт заголовков и логотипа (self-host
// вместо Google Fonts CDN: тот же весовой диапазон 200..900, без FOUT);
// Inter Variable — основной текст; Golos Text — кириллица-страховка;
// IBM Plex Mono — метаданные и капс-подписи.
import '@fontsource-variable/inter';
import '@fontsource-variable/golos-text';
import '@fontsource-variable/unbounded';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/cyrillic-500.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/demo.css';
import './styles/previews.css';
import './styles/studio.css';
import './styles/games.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
