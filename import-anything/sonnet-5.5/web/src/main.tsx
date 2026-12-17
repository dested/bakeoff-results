import { render } from 'preact'
import '@fontsource-variable/figtree'
import '@fontsource-variable/fraunces'
import './styles.css'
import { App } from './App'
import { useSandbox } from './api'

const film = new URLSearchParams(location.search).get('film') === '1'
if (film) {
  // its own empty book, thrown away afterwards
  useSandbox()
  document.documentElement.classList.add('film')
}

render(<App film={film} />, document.getElementById('app')!)

if (film) void import('./film').then((m) => m.run())
