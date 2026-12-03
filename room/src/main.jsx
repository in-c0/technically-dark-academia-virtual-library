import { createRoot } from 'react-dom/client';
import 'lenis/dist/lenis.css';
import './room.css';
import App from './App.jsx';

const root = createRoot(document.getElementById('root'));
fetch('data/room.json').then((r) => r.json()).then((D) => root.render(<App D={D} />))
  .catch(() => { document.getElementById('root').innerHTML = '<p style="padding:24px">The shelves could not be loaded. Reload to try again.</p>'; });
