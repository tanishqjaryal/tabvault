import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { hydrateWallpaperSync } from './utils/wallpapers';
import './styles/globals.css';

// Paint cached theme + wallpaper synchronously on frame 0 (0ms flash/lag)
hydrateWallpaperSync();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
