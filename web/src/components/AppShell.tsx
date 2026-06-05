'use client';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Box from '@mui/material/Box';
import { Brightness4, Brightness7, NotificationsActive } from '@mui/icons-material';
import { useColorMode } from './Providers';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { toggle, mode } = useColorMode();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar position="sticky" color="default" elevation={1}>
        <Toolbar>
          <NotificationsActive sx={{ color: 'primary.main', mr: 1 }} />
          <Typography variant="h6" sx={{ fontWeight: 700, flex: 1, color: 'primary.main' }}>
            Knaq
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mr: 2 }}>
            Alice Johnson · Brookfield Properties
          </Typography>
          <IconButton onClick={toggle} color="inherit">
            {mode === 'dark' ? <Brightness7 /> : <Brightness4 />}
          </IconButton>
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ flex: 1, p: { xs: 2, md: 3 } }}>
        {children}
      </Box>
    </Box>
  );
}
