import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initializeEnvConfig } from './config';
import './index.css';

// Initialize environment configuration from Vite environment variables
initializeEnvConfig(import.meta.env);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
