'use client';
import { useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Alert from '@mui/material/Alert';
import Grid from '@mui/material/Grid';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import IconButton from '@mui/material/IconButton';
import { ArrowBack, CheckCircle, PersonAdd, PlayArrow, DoNotDisturb, Refresh } from '@mui/icons-material';
import {
  useGetAlertQuery,
  useAcknowledgeAlertMutation,
  useDismissAlertMutation,
  useReopenAlertMutation,
} from '@/features/alerts/api/alertsApi';
import { SeverityChip } from '@/components/SeverityChip';
import { StatusChip } from '@/components/StatusChip';
import { RelativeTime } from '@/components/RelativeTime';
import { UserAvatar } from '@/components/UserAvatar';
import { TimelinePanel } from '@/features/alerts/components/TimelinePanel';
import { ResolveDialog } from '@/features/alerts/components/ResolveDialog';
import { AssignDialog } from '@/features/alerts/components/AssignDialog';

interface Props {
  params: Promise<{ id: string }>;
}

export default function AlertDetailPage({ params }: Props) {
  const { id } = use(params);
  const alertId = Number(id);
  const router = useRouter();
  const [resolveOpen, setResolveOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);

  const { data: alert, isLoading, isError, error } = useGetAlertQuery(alertId);
  const [acknowledge, { isLoading: acking }] = useAcknowledgeAlertMutation();
  const [dismiss, { isLoading: dismissing }] = useDismissAlertMutation();
  const [reopen, { isLoading: reopening }] = useReopenAlertMutation();

  if (isLoading) {
    return (
      <Box>
        <Skeleton variant="rectangular" height={60} sx={{ mb: 2 }} />
        <Skeleton variant="rectangular" height={200} sx={{ mb: 2 }} />
        <Skeleton variant="rectangular" height={300} />
      </Box>
    );
  }

  if (isError || !alert) {
    const errMsg =
      (error as { data?: { detail: string } })?.data?.detail ?? 'Alert not found';
    return (
      <Alert severity="error" action={<Button onClick={() => router.back()}>Back</Button>}>
        {errMsg}
      </Alert>
    );
  }

  const alertTitle = alert.alert_type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const isTerminal = alert.status === 'resolved' || alert.status === 'dismissed';

  return (
    <Box>
      {/* Back */}
      <Stack direction="row" sx={{ alignItems: 'center', mb: 2 }} spacing={1}>
        <IconButton onClick={() => router.push('/alerts')} size="small">
          <ArrowBack />
        </IconButton>
        <Typography variant="body2" color="text.secondary">
          Back to queue
        </Typography>
      </Stack>

      {/* Header */}
      <Paper variant="outlined" sx={{ p: 3, mb: 2 }}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <SeverityChip severity={alert.severity} />
            <StatusChip status={alert.status} />
            <Box sx={{ flex: 1 }}>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                {alertTitle}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {alert.device.name ?? alert.device_id} — {alert.device.location}
              </Typography>
            </Box>
            <Typography variant="caption" color="text.disabled">
              <RelativeTime epochMs={alert.triggered_at} />
            </Typography>
          </Stack>

          {/* Action buttons based on status */}
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            {alert.status === 'new' && (
              <Button
                variant="contained"
                startIcon={<CheckCircle />}
                onClick={() => acknowledge(alert.id)}
                disabled={acking}
              >
                Acknowledge
              </Button>
            )}
            {alert.status === 'acknowledged' && (
              <Button
                variant="contained"
                color="success"
                startIcon={<PlayArrow />}
                onClick={() => setResolveOpen(true)}
              >
                Resolve
              </Button>
            )}
            {!isTerminal && (
              <Button
                variant="outlined"
                startIcon={<PersonAdd />}
                onClick={() => setAssignOpen(true)}
              >
                {alert.assigned_to ? 'Reassign' : 'Assign'}
              </Button>
            )}
            {!isTerminal && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<DoNotDisturb />}
                onClick={() => dismiss({ id: alert.id })}
                disabled={dismissing}
              >
                Dismiss
              </Button>
            )}
            {isTerminal && (
              <Button
                variant="outlined"
                startIcon={<Refresh />}
                onClick={() => reopen(alert.id)}
                disabled={reopening}
              >
                Reopen
              </Button>
            )}
          </Stack>
        </Stack>
      </Paper>

      <Grid container spacing={2}>
        {/* Left column */}
        <Grid size={{ xs: 12, md: 7 }}>
          {/* Metric card */}
          {alert.reading_name && alert.reading_value != null && (
            <Card variant="outlined" sx={{ mb: 2 }}>
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Triggered Reading
                </Typography>
                <Stack direction="row" spacing={2} sx={{ alignItems: 'baseline' }}>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: 'error.main' }}>
                    {alert.reading_value}
                  </Typography>
                  <Typography variant="body1" color="text.secondary" sx={{ textTransform: 'uppercase', fontSize: 12 }}>
                    {alert.reading_name}
                  </Typography>
                  {alert.threshold != null && (
                    <>
                      <Typography variant="body2" color="text.disabled">
                        /
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Threshold: {alert.threshold}
                      </Typography>
                    </>
                  )}
                </Stack>
              </CardContent>
            </Card>
          )}

          {/* Assignee */}
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Assignee
            </Typography>
            {alert.assignee ? (
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <UserAvatar name={alert.assignee.name ?? 'Unknown'} size={36} />
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {alert.assignee.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {alert.assignee.role}
                  </Typography>
                </Box>
                {!isTerminal && (
                  <Button size="small" onClick={() => setAssignOpen(true)}>
                    Change
                  </Button>
                )}
              </Stack>
            ) : (
              <Stack direction="row" sx={{ alignItems: 'center' }} spacing={1}>
                <Typography variant="body2" color="text.disabled">
                  Unassigned
                </Typography>
                {!isTerminal && (
                  <Button size="small" onClick={() => setAssignOpen(true)}>
                    Assign
                  </Button>
                )}
              </Stack>
            )}
          </Paper>

          {/* Resolution details (if resolved) */}
          {alert.status === 'resolved' && alert.resolution_type && (
            <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Resolution
              </Typography>
              <Stack spacing={1}>
                <Chip
                  label={alert.resolution_type.replace(/_/g, ' ')}
                  color="success"
                  size="small"
                  sx={{ width: 'fit-content', textTransform: 'capitalize' }}
                />
                {alert.resolution_root_cause && (
                  <Typography variant="body2">
                    <strong>Root Cause:</strong> {alert.resolution_root_cause}
                  </Typography>
                )}
                {alert.resolution_action_taken && (
                  <Typography variant="body2">
                    <strong>Action:</strong> {alert.resolution_action_taken}
                  </Typography>
                )}
                {alert.resolution_preventive_measures && (
                  <Typography variant="body2">
                    <strong>Preventive Measures:</strong> {alert.resolution_preventive_measures}
                  </Typography>
                )}
                {alert.resolution_time_spent_minutes != null && (
                  <Typography variant="caption" color="text.secondary">
                    Time spent: {alert.resolution_time_spent_minutes} min
                  </Typography>
                )}
              </Stack>
            </Paper>
          )}
        </Grid>

        {/* Right column — timeline */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <TimelinePanel
              alertId={alert.id}
              entries={alert.timeline ?? []}
              isTerminal={isTerminal}
            />
          </Paper>
        </Grid>
      </Grid>

      {/* Dialogs */}
      <ResolveDialog
        alertId={alert.id}
        open={resolveOpen}
        onClose={() => setResolveOpen(false)}
      />
      {assignOpen && (
        <AssignDialog alert={alert} open={assignOpen} onClose={() => setAssignOpen(false)} />
      )}
    </Box>
  );
}
