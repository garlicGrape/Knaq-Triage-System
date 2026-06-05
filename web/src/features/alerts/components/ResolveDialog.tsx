'use client';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import { useResolveAlertMutation } from '../api/alertsApi';
import type { ResolveFormValues } from '../types';

const RESOLUTION_TYPES = [
  { value: 'fixed', label: 'Fixed' },
  { value: 'false_alarm', label: 'False Alarm' },
  { value: 'known_issue', label: 'Known Issue' },
  { value: 'deferred', label: 'Deferred' },
  { value: 'cannot_reproduce', label: 'Cannot Reproduce' },
];

const schema = Yup.object({
  resolution_type: Yup.string().required('Resolution type is required'),
  root_cause: Yup.string().trim().required('Root cause is required'),
  action_taken: Yup.string().trim().required('Action taken is required'),
  preventive_measures: Yup.string(),
  time_spent_minutes: Yup.number()
    .typeError('Must be a number')
    .positive('Must be positive')
    .integer('Must be a whole number'),
});

interface Props {
  alertId: number;
  open: boolean;
  onClose: () => void;
}

export function ResolveDialog({ alertId, open, onClose }: Props) {
  const [resolve, { isLoading, error }] = useResolveAlertMutation();

  const formik = useFormik<ResolveFormValues>({
    initialValues: {
      resolution_type: '',
      root_cause: '',
      action_taken: '',
      preventive_measures: '',
      time_spent_minutes: '',
    },
    validationSchema: schema,
    onSubmit: async (values) => {
      await resolve({ id: alertId, ...values }).unwrap();
      formik.resetForm();
      onClose();
    },
  });

  const apiError = error && 'data' in error ? (error.data as { detail: string }).detail : null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={formik.handleSubmit}>
        <DialogTitle>Resolve Alert</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {apiError && <Alert severity="error">{apiError}</Alert>}
            <TextField
              select
              fullWidth
              name="resolution_type"
              label="Resolution Type *"
              value={formik.values.resolution_type}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.resolution_type && Boolean(formik.errors.resolution_type)}
              helperText={formik.touched.resolution_type && formik.errors.resolution_type}
            >
              {RESOLUTION_TYPES.map((rt) => (
                <MenuItem key={rt.value} value={rt.value}>
                  {rt.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              name="root_cause"
              label="Root Cause *"
              value={formik.values.root_cause}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.root_cause && Boolean(formik.errors.root_cause)}
              helperText={formik.touched.root_cause && formik.errors.root_cause}
            />
            <TextField
              fullWidth
              multiline
              rows={3}
              name="action_taken"
              label="Action Taken *"
              value={formik.values.action_taken}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.action_taken && Boolean(formik.errors.action_taken)}
              helperText={formik.touched.action_taken && formik.errors.action_taken}
            />
            <TextField
              fullWidth
              multiline
              rows={2}
              name="preventive_measures"
              label="Preventive Measures (optional)"
              value={formik.values.preventive_measures}
              onChange={formik.handleChange}
            />
            <TextField
              fullWidth
              name="time_spent_minutes"
              label="Time Spent (minutes, optional)"
              type="number"
              value={formik.values.time_spent_minutes}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={
                formik.touched.time_spent_minutes && Boolean(formik.errors.time_spent_minutes)
              }
              helperText={formik.touched.time_spent_minutes && formik.errors.time_spent_minutes}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={isLoading || !formik.isValid || !formik.dirty}
            startIcon={isLoading ? <CircularProgress size={16} /> : null}
          >
            Resolve
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
