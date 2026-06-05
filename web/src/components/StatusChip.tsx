'use client';
import Chip from '@mui/material/Chip';
import type { AlertStatus } from '@/features/alerts/types';

const STATUS_MAP: Record<
  AlertStatus,
  { label: string; color: 'default' | 'primary' | 'success' | 'error' | 'warning' | 'info' }
> = {
  new: { label: 'New', color: 'warning' },
  acknowledged: { label: 'Acknowledged', color: 'info' },
  resolved: { label: 'Resolved', color: 'success' },
  dismissed: { label: 'Dismissed', color: 'default' },
};

export function StatusChip({ status }: { status: AlertStatus }) {
  const { label, color } = STATUS_MAP[status] ?? { label: status, color: 'default' };
  return <Chip label={label} color={color} size="small" variant="outlined" />;
}
