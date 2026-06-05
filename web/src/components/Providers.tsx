'use client';
import { useState, createContext, useContext } from 'react';
import { Provider } from 'react-redux';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { store } from '@/lib/store';
import { getTheme } from '@/lib/theme';

type ColorMode = 'light' | 'dark';
const ColorModeContext = createContext<{ toggle: () => void; mode: ColorMode }>({
  toggle: () => {},
  mode: 'dark',
});

export function useColorMode() {
  return useContext(ColorModeContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ColorMode>('dark');
  const toggle = () => setMode((m) => (m === 'dark' ? 'light' : 'dark'));
  const theme = getTheme(mode);

  return (
    <ColorModeContext.Provider value={{ toggle, mode }}>
      <Provider store={store}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          {children}
        </ThemeProvider>
      </Provider>
    </ColorModeContext.Provider>
  );
}
