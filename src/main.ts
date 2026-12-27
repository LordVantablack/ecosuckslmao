import '@fontsource-variable/gabarito'
import { mount } from 'svelte'
import App from './App.svelte'
import './data/install.svelte'
import './data/look.svelte'
import './tokens.css'
import './base.css'
mount(App, { target: document.getElementById('app')! })
document.addEventListener('touchstart', () => {}, { passive: true }) // iPhones only show a button as pressed once something listens
