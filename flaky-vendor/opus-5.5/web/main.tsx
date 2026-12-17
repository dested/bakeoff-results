import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { Shop, OrderPage } from './shop'
import { Desk } from './desk'
import { Film } from './film'

function App() {
  const [loc, setLoc] = useState(location.pathname + location.search)
  useEffect(() => {
    const f = () => {
      setLoc(location.pathname + location.search)
      scrollTo(0, 0)
    }
    addEventListener('popstate', f)
    return () => removeEventListener('popstate', f)
  }, [])
  const url = new URL(loc, location.origin)
  const path = url.pathname
  if (url.searchParams.get('film') === '1') {
    document.title = 'Pinwheel · a windy Saturday'
    return <Film />
  }
  if (path === '/status' || path === '/desk') {
    document.title = 'Pinwheel · Shop desk'
    return <Desk />
  }
  const m = /^\/order\/([^/]+)$/.exec(path)
  if (m) {
    document.title = 'Pinwheel · Your order'
    return <OrderPage id={decodeURIComponent(m[1]!)} again={url.searchParams.get('again') === '1'} />
  }
  document.title = 'Pinwheel Kites'
  return <Shop key={loc} />
}

render(<App />, document.getElementById('app')!)
