import React from 'react';
import ReactDOM from 'react-dom/client';
import { ListApp } from './ListApp';
import './list.scss';

const root = document.getElementById('root');
if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <ListApp />
    </React.StrictMode>
  );
}
