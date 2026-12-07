import { useCallback, useEffect, useState } from 'react'

/** Tiny hash router:  #/requests/pending?status=Pending  ->  { path: 'requests/pending', params } */
function parse() {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const [path, query = ''] = raw.split('?')
  return { path: path.replace(/\/$/, '') || 'dashboard', params: new URLSearchParams(query) }
}

export function useRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = useCallback((to: string) => { window.location.hash = `/${to}` }, [])
  return { ...route, go }
}
