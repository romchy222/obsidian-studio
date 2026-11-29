import React from 'react';
import ReactDOM from 'react-dom/client';
import 'katex/dist/katex.min.css';
import './styles/kairos.css';
import { KairosApp } from './kairos/KairosApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <KairosApp />
  </React.StrictMode>
);
