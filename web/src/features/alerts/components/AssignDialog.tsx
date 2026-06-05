'use client';
import { useState } from 'react';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemAvatar from '@mui/material/ListItemAvatar';
import ListItemText from '@mui/material/ListItemText';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import { UserAvatar } from '@/components/UserAvatar';
import { useGetUsersQuery } from '../api/usersApi';
import { useAssignAlertMutation } from '../api/alertsApi';
import type { Alert as AlertType } from '../types';

interface Props {
  alert: AlertType;
  open: boolean;
  onClose: () => void;
}

export function AssignDialog({ alert, open, onClose }: Props) {
  const { data: users = [], isLoading: usersLoading } = useGetUsersQuery();
  const [assign, { isLoading, error }] = useAssignAlertMutation();
  const [selectedId, setSelectedId] = useState<string>(alert.assigned_to ?? '');
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');

  const filtered = users.filter((u) =>
    u.name.toLowerCase().includes(search.toLowerCase())
  );

  const apiError = error && 'data' in error ? (error.data as { detail: string }).detail : null;

  const handleAssign = async () => {
    if (!selectedId) return;
    await assign({ id: alert.id, assignee_id: selectedId, note }).unwrap();
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Assign Alert</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {apiError && <Alert severity="error">{apiError}</Alert>}
          <TextField
            fullWidth
            size="small"
            placeholder="Search team members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {usersLoading ? (
            <CircularProgress size={24} sx={{ mx: 'auto' }} />
          ) : (
            <List dense disablePadding>
              {filtered.map((u) => (
                <ListItemButton
                  key={u.id}
                  selected={selectedId === u.id}
                  onClick={() => setSelectedId(u.id)}
                  sx={{ borderRadius: 1 }}
                >
                  <ListItemAvatar>
                    <UserAvatar name={u.name} size={36} />
                  </ListItemAvatar>
                  <ListItemText primary={u.name} secondary={u.role} />
                </ListItemButton>
              ))}
            </List>
          )}
          <TextField
            fullWidth
            size="small"
            label="Reason (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            multiline
            rows={2}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={!selectedId || isLoading}
          onClick={handleAssign}
          startIcon={isLoading ? <CircularProgress size={16} /> : null}
        >
          Assign
        </Button>
      </DialogActions>
    </Dialog>
  );
}
