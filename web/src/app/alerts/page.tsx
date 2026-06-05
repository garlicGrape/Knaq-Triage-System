'use client';
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Checkbox from '@mui/material/Checkbox';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Skeleton from '@mui/material/Skeleton';
import Pagination from '@mui/material/Pagination';
import { Search } from '@mui/icons-material';
import { useGetAlertsQuery, useBulkAcknowledgeMutation } from '@/features/alerts/api/alertsApi';
import { useGetDevicesQuery } from '@/features/alerts/api/devicesApi';
import { AlertRow } from '@/features/alerts/components/AlertRow';
import { AssignDialog } from '@/features/alerts/components/AssignDialog';
import {
  setSeverity,
  setStatus,
  setDeviceId,
  setSearch,
  setPage,
  setSort,
  clearFilters,
} from '@/features/alerts/slices/filtersSlice';
import TableSortLabel from '@mui/material/TableSortLabel';
import { toggleSelection, selectAll, clearSelection } from '@/features/alerts/slices/selectionSlice';
import type { RootState } from '@/lib/store';
import type { Alert as AlertType, AlertStatus, AlertSeverity } from '@/features/alerts/types';
import type { SortField } from '@/features/alerts/slices/filtersSlice';

const SEVERITY_OPTIONS: { value: AlertSeverity; color: 'error' | 'warning' | 'info' }[] = [
  { value: 'critical', color: 'error' },
  { value: 'warning', color: 'warning' },
  { value: 'info', color: 'info' },
];

const STATUS_OPTIONS: AlertStatus[] = ['new', 'acknowledged', 'resolved', 'dismissed'];

type SummaryKey = 'new' | 'acknowledged' | 'resolved' | 'dismissed';

const SUMMARY_ENTRIES: { key: SummaryKey; label: string }[] = [
  { key: 'new', label: 'New' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'dismissed', label: 'Dismissed' },
];

export default function AlertsPage() {
  const dispatch = useDispatch();
  const filters = useSelector((s: RootState) => s.alertFilters);
  const { selectedIds } = useSelector((s: RootState) => s.selection);
  const [assignTarget, setAssignTarget] = useState<AlertType | null>(null);
  const [bulkAck] = useBulkAcknowledgeMutation();
  const [searchInput, setSearchInput] = useState(filters.q ?? '');

  const { data, isLoading, isError, error } = useGetAlertsQuery(filters);
  const { data: devices = [] } = useGetDevicesQuery();

  const alerts = data?.alerts ?? [];
  const summary = data?.summary ?? { new: 0, acknowledged: 0, resolved: 0, dismissed: 0 };
  const total = data?.total ?? 0;

  const allPageIds = alerts.map((a) => a.id);
  const allSelected = allPageIds.length > 0 && allPageIds.every((id) => selectedIds.includes(id));

  const SEVERITY_ORDER: Record<string, number> = { critical: 0, warning: 1, info: 2 };
  const STATUS_ORDER: Record<string, number> = { new: 0, acknowledged: 1, resolved: 2, dismissed: 3 };

  const sortedAlerts = [...alerts].sort((a, b) => {
    const dir = filters.sortDir === 'asc' ? 1 : -1;
    if (filters.sortField === 'severity') {
      return ((SEVERITY_ORDER[a.severity] ?? 99) - (SEVERITY_ORDER[b.severity] ?? 99)) * dir;
    }
    if (filters.sortField === 'triggered_at') {
      return (a.triggered_at - b.triggered_at) * dir;
    }
    if (filters.sortField === 'status') {
      return ((STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99)) * dir;
    }
    return 0;
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    dispatch(setSearch(searchInput || undefined));
  };

  const toggleSeverity = (s: AlertSeverity) => {
    dispatch(setSeverity(filters.severity === s ? undefined : s));
  };

  const toggleStatus = (s: AlertStatus) => {
    const current = filters.status ?? [];
    if (current.includes(s)) {
      const next = current.filter((x) => x !== s);
      dispatch(setStatus(next.length ? next : undefined));
    } else {
      dispatch(setStatus([...current, s]));
    }
  };

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700 }} gutterBottom>
        Alert Queue
      </Typography>

      {/* Summary bar — each card clickable to filter by that status */}
      <Stack direction="row" spacing={1.5} sx={{ mb: 2, flexWrap: 'wrap' }}>
        {SUMMARY_ENTRIES.map(({ key, label }) => (
          <Paper
            key={key}
            variant="outlined"
            onClick={() => toggleStatus(key)}
            sx={{
              px: 2,
              py: 1,
              cursor: 'pointer',
              minWidth: 90,
              borderColor: filters.status?.includes(key) ? 'primary.main' : 'divider',
              borderWidth: filters.status?.includes(key) ? 2 : 1,
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {summary[key]}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {label}
            </Typography>
          </Paper>
        ))}
      </Stack>

      {/* Filters row */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack spacing={2}>
          {/* Search + device row */}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: 'flex-end' }}>
            <Box component="form" onSubmit={handleSearchSubmit} sx={{ flex: 1, minWidth: 200 }}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search by alert type or device..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search fontSize="small" />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Box>

            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Building / Device</InputLabel>
              <Select
                label="Building / Device"
                value={filters.device_id ?? ''}
                onChange={(e) => dispatch(setDeviceId(e.target.value || undefined))}
              >
                <MenuItem value="">All devices</MenuItem>
                {devices.map((d) => (
                  <MenuItem key={d.device_id} value={d.device_id}>
                    {d.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button size="small" onClick={() => { dispatch(clearFilters()); setSearchInput(''); }}>
              Clear all
            </Button>
          </Stack>

          {/* Severity multi-select chips */}
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ mr: 1 }}>
              Severity:
            </Typography>
            {SEVERITY_OPTIONS.map(({ value, color }) => (
              <Chip
                key={value}
                label={value}
                size="small"
                color={filters.severity === value ? color : 'default'}
                variant={filters.severity === value ? 'filled' : 'outlined'}
                onClick={() => toggleSeverity(value)}
                sx={{ textTransform: 'capitalize', cursor: 'pointer' }}
              />
            ))}
          </Stack>

          {/* Status chips */}
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography variant="caption" color="text.secondary" sx={{ mr: 1 }}>
              Status:
            </Typography>
            {STATUS_OPTIONS.map((s) => (
              <Chip
                key={s}
                label={s}
                size="small"
                color={filters.status?.includes(s) ? 'primary' : 'default'}
                variant={filters.status?.includes(s) ? 'filled' : 'outlined'}
                onClick={() => toggleStatus(s)}
                sx={{ textTransform: 'capitalize', cursor: 'pointer' }}
              />
            ))}
          </Stack>
        </Stack>
      </Paper>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <Alert
          severity="info"
          sx={{ mb: 2 }}
          action={
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="contained"
                onClick={async () => {
                  await bulkAck(selectedIds).unwrap();
                  dispatch(clearSelection());
                }}
              >
                Acknowledge ({selectedIds.length})
              </Button>
              <Button size="small" onClick={() => dispatch(clearSelection())}>
                Cancel
              </Button>
            </Stack>
          }
        >
          {selectedIds.length} alert{selectedIds.length !== 1 ? 's' : ''} selected
        </Alert>
      )}

      {/* Error state */}
      {isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {(error as { data?: { detail: string } })?.data?.detail ?? 'Failed to load alerts'}
        </Alert>
      )}

      {/* Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  size="small"
                  checked={allSelected}
                  indeterminate={selectedIds.length > 0 && !allSelected}
                  onChange={() => {
                    if (allSelected) dispatch(clearSelection());
                    else dispatch(selectAll(allPageIds));
                  }}
                />
              </TableCell>
              <TableCell sortDirection={filters.sortField === 'severity' ? filters.sortDir : false}>
                <TableSortLabel
                  active={filters.sortField === 'severity'}
                  direction={filters.sortField === 'severity' ? filters.sortDir : 'desc'}
                  onClick={() => dispatch(setSort('severity' as SortField))}
                >
                  Severity
                </TableSortLabel>
              </TableCell>
              <TableCell>Alert</TableCell>
              <TableCell>Device / Location</TableCell>
              <TableCell sortDirection={filters.sortField === 'triggered_at' ? filters.sortDir : false}>
                <TableSortLabel
                  active={filters.sortField === 'triggered_at'}
                  direction={filters.sortField === 'triggered_at' ? filters.sortDir : 'desc'}
                  onClick={() => dispatch(setSort('triggered_at' as SortField))}
                >
                  Triggered
                </TableSortLabel>
              </TableCell>
              <TableCell sortDirection={filters.sortField === 'status' ? filters.sortDir : false}>
                <TableSortLabel
                  active={filters.sortField === 'status'}
                  direction={filters.sortField === 'status' ? filters.sortDir : 'desc'}
                  onClick={() => dispatch(setSort('status' as SortField))}
                >
                  Status
                </TableSortLabel>
              </TableCell>
              <TableCell>Assignee</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <TableCell key={j}>
                        <Skeleton variant="text" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : alerts.length === 0
              ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                      <Typography color="text.secondary">No alerts match your filters</Typography>
                    </TableCell>
                  </TableRow>
                )
              : sortedAlerts.map((alert) => (
                  <AlertRow
                    key={alert.id}
                    alert={alert}
                    selected={selectedIds.includes(alert.id)}
                    onToggleSelect={(id) => dispatch(toggleSelection(id))}
                    onAssign={(a) => setAssignTarget(a)}
                  />
                ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Pagination */}
      {total > 50 && (
        <Stack sx={{ alignItems: 'center', mt: 2 }}>
          <Pagination
            count={Math.ceil(total / 50)}
            page={filters.page ?? 1}
            onChange={(_, p) => dispatch(setPage(p))}
          />
        </Stack>
      )}

      {/* Assign dialog */}
      {assignTarget && (
        <AssignDialog
          alert={assignTarget}
          open={Boolean(assignTarget)}
          onClose={() => setAssignTarget(null)}
        />
      )}
    </Box>
  );
}
