'use client';
import { createTheme } from '@mui/material/styles';

export const getTheme = (mode: 'light' | 'dark') =>
  createTheme({
    palette: {
      mode,
      primary: { main: '#EFC01A' },
      secondary: { main: '#4B8189' },
      error: { main: '#F44336' },
      warning: { main: '#FFA726' },
      info: { main: '#29B6F6' },
      success: { main: '#66BB6A' },
      ...(mode === 'dark'
        ? {
            background: { default: '#121212', paper: '#1E1E1E' },
          }
        : {
            background: { default: '#F5F5F5', paper: '#FFFFFF' },
          }),
    },
    typography: {
      fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    },
    components: {
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 6 },
        },
      },
    },
  });
