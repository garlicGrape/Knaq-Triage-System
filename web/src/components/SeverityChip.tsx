'use client';
import Chip from '@mui/material/Chip';
import type { AlertSeverity } from '@/features/alerts/types';

const SEVERITY_MAP: Record<AlertSeverity, { label: string; color: 'error' | 'warning' | 'info' }> =
  {
    critical: { label: 'Critical', color: 'error' },
    warning: { label: 'Warning', color: 'warning' },
    info: { label: 'Info', color: 'info' },
  };

export function SeverityChip({ severity }: { severity: AlertSeverity }) {
  const { label, color } = SEVERITY_MAP[severity] ?? { label: severity, color: 'info' };
  return <Chip label={label} color={color} size="small" />;
}
