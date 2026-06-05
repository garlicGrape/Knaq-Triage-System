'use client';
import { formatDistanceToNow } from 'date-fns';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

export function RelativeTime({ epochMs }: { epochMs: number }) {
  const date = new Date(epochMs);
  const relative = formatDistanceToNow(date, { addSuffix: true });
  const absolute = date.toLocaleString();
  return (
    <Tooltip title={absolute} arrow>
      <Typography variant="body2" component="span" sx={{ cursor: 'default' }}>
        {relative}
      </Typography>
    </Tooltip>
  );
}
