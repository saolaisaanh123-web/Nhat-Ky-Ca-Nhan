import { useEffect, useState } from 'react'

type Theme = 'system' | 'light' | 'dark'

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const value = localStorage.getItem('archive-theme')
    return value === 'light' || value === 'dark' ? value : 'system'
  })
  useEffect(() => {
    const preference = matchMedia('(prefers-color-scheme: dark)')
    function apply() {
      const dark = theme === 'dark' || (theme === 'system' && preference.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#281d28' : '#fbdde4')
    }
    apply()
    preference.addEventListener('change', apply)
    return () => preference.removeEventListener('change', apply)
  }, [theme])
  return <label>Giao diện<select value={theme} onChange={event => {
    const value = event.target.value as Theme
    localStorage.setItem('archive-theme', value)
    setTheme(value)
  }}><option value="system">Theo thiết bị</option><option value="light">Sáng</option><option value="dark">Tối</option></select></label>
}
