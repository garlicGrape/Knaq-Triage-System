'use client';
import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import {
  CheckCircleOutlined,
  PersonAddAlt1,
  NoteAlt,
  PlayCircleOutlined,
  HighlightOff,
  RestartAlt,
  Refresh,
  FiberNew,
} from '@mui/icons-material';
import { useAddNoteMutation } from '../api/alertsApi';
import type { TimelineEntry } from '../types';
import { RelativeTime } from '@/components/RelativeTime';

const ACTION_ICONS: Record<string, React.ReactNode> = {
  created: <FiberNew color="warning" fontSize="small" />,
  acknowledged: <CheckCircleOutlined color="info" fontSize="small" />,
  assigned: <PersonAddAlt1 color="secondary" fontSize="small" />,
  resolved: <PlayCircleOutlined color="success" fontSize="small" />,
  dismissed: <HighlightOff color="error" fontSize="small" />,
  reopened: <RestartAlt color="warning" fontSize="small" />,
  note: <NoteAlt fontSize="small" />,
  recovery_received: <Refresh color="success" fontSize="small" />,
};

function TimelineItem({ entry, isLast }: { entry: TimelineEntry; isLast: boolean }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ py: 1, position: 'relative' }}>
      {/* Vertical connecting line */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          width: 20,
          flexShrink: 0,
        }}
      >
        <Box sx={{ mt: 0.3, zIndex: 1 }}>
          {ACTION_ICONS[entry.action] ?? <NoteAlt fontSize="small" />}
        </Box>
        {!isLast && (
          <Box
            sx={{
              flex: 1,
              width: 2,
              bgcolor: 'divider',
              mt: 0.5,
              minHeight: 16,
            }}
          />
        )}
      </Box>
      <Box sx={{ flex: 1 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
            {entry.action.replace(/_/g, ' ')}
          </Typography>
          {entry.user_name && (
            <Typography variant="body2" color="text.secondary">
              by {entry.user_name}
            </Typography>
          )}
          <Typography variant="caption" color="text.disabled">
            <RelativeTime epochMs={entry.timestamp} />
          </Typography>
        </Stack>
        {entry.details && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {entry.details}
          </Typography>
        )}
        {entry.note && (
          <Typography
            variant="body2"
            sx={{ mt: 0.5, pl: 1, borderLeft: '2px solid', borderColor: 'divider', fontStyle: 'italic' }}
          >
            {entry.note}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

interface Props {
  alertId: number;
  entries: TimelineEntry[];
  isTerminal: boolean;
}

export function TimelinePanel({ alertId, entries, isTerminal }: Props) {
  const [note, setNote] = useState('');
  const [addNote, { isLoading, error }] = useAddNoteMutation();
  const apiError = error && 'data' in error ? (error.data as { detail: string }).detail : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    await addNote({ id: alertId, note: note.trim() }).unwrap();
    setNote('');
  };

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }} gutterBottom>
        Timeline
      </Typography>
      <Stack>
        {entries.map((e, i) => (
          <TimelineItem key={e.id} entry={e} isLast={i === entries.length - 1} />
        ))}
      </Stack>

      {!isTerminal && (
        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 2 }}>
          <Divider sx={{ mb: 2 }} />
          <Typography variant="subtitle2" gutterBottom>
            Add Note
          </Typography>
          {apiError && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {apiError}
            </Alert>
          )}
          <Stack direction="row" spacing={1}>
            <TextField
              fullWidth
              size="small"
              placeholder="Write a note..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              multiline
              rows={2}
            />
            <Button
              type="submit"
              variant="outlined"
              disabled={!note.trim() || isLoading}
              sx={{ alignSelf: 'flex-end' }}
              startIcon={isLoading ? <CircularProgress size={14} /> : null}
            >
              Add
            </Button>
          </Stack>
        </Box>
      )}
    </Box>
  );
}
