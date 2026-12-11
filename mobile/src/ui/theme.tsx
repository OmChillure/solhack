import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useColorScheme } from 'react-native'

/** The website's colour roles (frontend/src/app/tailwind.css), dark and light. */
const dark = {
  ink: '#000000',
  surface: '#0c0c0f',
  surface2: '#141418',
  surface3: '#1c1c22',
  hair: 'rgba(255,255,255,0.09)',
  hairStrong: 'rgba(255,255,255,0.16)',
  text: '#f4f4f5',
  text2: '#a1a1aa',
  text3: '#71717a',
  onText: '#000000',
  accent: '#3d7bf0',
  accentText: '#6a9cf5',
  good: '#0aac23',
  goodText: '#3ccf55',
  bad: '#dc3c3d',
  badText: '#f0696a',
  solText: '#c6b4ff',
  mark: '#b4b4ba',
  alloc: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'],
  allocRest: '#3a3a44',
}
export type Colors = typeof dark
const light: Colors = {
  ink: '#ffffff',
  surface: '#fafafa',
  surface2: '#f3f3f5',
  surface3: '#eaeaee',
  hair: 'rgba(0,0,0,0.09)',
  hairStrong: 'rgba(0,0,0,0.16)',
  text: '#0a0a0b',
  text2: '#52525b',
  text3: '#6b6b74',
  onText: '#ffffff',
  accent: '#1d5bd8',
  accentText: '#1d5bd8',
  good: '#0a9a20',
  goodText: '#0a7d1e',
  bad: '#d23536',
  badText: '#c02a2b',
  solText: '#6b3fd4',
  mark: '#3d3e43',
  alloc: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'],
  allocRest: '#c9c9d1',
}

type Mode = 'light' | 'dark'
const KEY = 'tape-theme'
const Ctx = createContext<{ c: Colors; mode: Mode; toggle: () => void } | null>(null)

/** Follows the phone's light or dark setting until the user picks one. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme()
  const [picked, setPicked] = useState<Mode | null>(null)
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => (v === 'light' || v === 'dark') && setPicked(v)).catch(() => {})
  }, [])
  const mode: Mode = picked ?? (system === 'light' ? 'light' : 'dark')
  const value = useMemo(
    () => ({
      c: mode === 'dark' ? dark : light,
      mode,
      toggle: () => {
        const next: Mode = mode === 'dark' ? 'light' : 'dark'
        setPicked(next)
        AsyncStorage.setItem(KEY, next).catch(() => {})
      },
    }),
    [mode],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTheme() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useTheme must be used inside <ThemeProvider>')
  return v
}
export const useColors = () => useTheme().c
