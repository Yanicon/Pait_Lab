import React from 'react';
import ReactDOM from 'react-dom/client';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import { Theme } from '@astryxdesign/core/theme';
import { themes, defaultThemeSlug } from './astryx-themes';
// Local PAIT Lab fonts, including Cyrillic; no external font request.
import '@fontsource-variable/golos-text';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/demo.css';
import './styles/visual-contract.css';
import App from './App';
import { installTypography } from './typography';

installTypography(document.body);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Theme theme={themes[defaultThemeSlug]} mode="light">
      <App />
    </Theme>
  </React.StrictMode>
);
