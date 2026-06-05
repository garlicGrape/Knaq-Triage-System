'use client';
import TableRow from '@mui/material/TableRow';
import TableCell from '@mui/material/TableCell';
import Checkbox from '@mui/material/Checkbox';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Visibility, PersonAdd, CheckCircle } from '@mui/icons-material';
import { useRouter } from 'next/navigation';
import { SeverityChip } from '@/components/SeverityChip';
import { StatusChip } from '@/components/StatusChip';
import { RelativeTime } from '@/components/RelativeTime';
import { UserAvatar } from '@/components/UserAvatar';
import { useAcknowledgeAlertMutation } from '../api/alertsApi';
import type { Alert } from '../types';

interface Props {
  alert: Alert;
  selected: boolean;
  onToggleSelect: (id: number) => void;
  onAssign: (alert: Alert) => void;
}

export function AlertRow({ alert, selected, onToggleSelect, onAssign }: Props) {
  const router = useRouter();
  const [acknowledge, { isLoading: acking }] = useAcknowledgeAlertMutation();

  const alertTitle = alert.alert_type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <TableRow
      hover
      selected={selected}
      sx={{ cursor: 'pointer' }}
      onClick={() => router.push(`/alerts/${alert.id}`)}
    >
      <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
        <Checkbox checked={selected} onChange={() => onToggleSelect(alert.id)} size="small" />
      </TableCell>
      <TableCell>
        <SeverityChip severity={alert.severity} />
      </TableCell>
      <TableCell>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {alertTitle}
        </Typography>
        {alert.reading_name && alert.reading_value != null && alert.threshold != null && (
          <Typography variant="caption" color="text.secondary">
            {alert.reading_name}: {alert.reading_value} / threshold {alert.threshold}
          </Typography>
        )}
      </TableCell>
      <TableCell>
        <Typography variant="body2">{alert.device.name ?? alert.device_id}</Typography>
        <Typography variant="caption" color="text.secondary">
          {alert.device.location}
        </Typography>
      </TableCell>
      <TableCell>
        <RelativeTime epochMs={alert.triggered_at} />
      </TableCell>
      <TableCell>
        <StatusChip status={alert.status} />
      </TableCell>
      <TableCell>
        {alert.assignee ? (
          <UserAvatar name={alert.assignee.name ?? 'Unknown'} size={28} />
        ) : (
          <Typography variant="caption" color="text.disabled">
            Unassigned
          </Typography>
        )}
      </TableCell>
      <TableCell onClick={(e) => e.stopPropagation()}>
        <Stack direction="row" spacing={0.5}>
          {alert.status === 'new' && (
            <Tooltip title="Acknowledge">
              <span>
                <IconButton
                  size="small"
                  onClick={() => acknowledge(alert.id)}
                  disabled={acking}
                  color="info"
                >
                  <CheckCircle fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          )}
          {alert.status !== 'resolved' && alert.status !== 'dismissed' && (
            <Tooltip title="Assign">
              <IconButton size="small" onClick={() => onAssign(alert)} color="secondary">
                <PersonAdd fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title="View Detail">
            <IconButton
              size="small"
              onClick={() => router.push(`/alerts/${alert.id}`)}
            >
              <Visibility fontSize="small" />
            </IconButton>
          </Tooltip>
        </Stack>
      </TableCell>
    </TableRow>
  );
}
