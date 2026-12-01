import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';
import { registerPwa } from './lib/pwa.svelte.ts';

mount(App, { target: document.getElementById('app')! });
registerPwa();
