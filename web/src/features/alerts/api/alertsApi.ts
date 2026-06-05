import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_URL, API_TOKEN } from '@/lib/auth';
import type {
  Alert,
  AlertFilters,
  AlertsResponse,
  AssignFormValues,
  ResolveFormValues,
} from '../types';

export const alertsApi = createApi({
  reducerPath: 'alertsApi',
  baseQuery: fetchBaseQuery({
    baseUrl: API_URL,
    prepareHeaders: (headers) => {
      headers.set('Authorization', `Bearer ${API_TOKEN}`);
      return headers;
    },
  }),
  tagTypes: ['Alert', 'AlertList'],
  endpoints: (builder) => ({
    getAlerts: builder.query<AlertsResponse, AlertFilters>({
      query: (filters) => {
        const params = new URLSearchParams();
        if (filters.severity) params.set('severity', filters.severity);
        if (filters.status) filters.status.forEach((s) => params.append('status', s));
        if (filters.device_id) params.set('device_id', filters.device_id);
        if (filters.assigned_to) params.set('assigned_to', filters.assigned_to);
        if (filters.q) params.set('q', filters.q);
        if (filters.from) params.set('from', String(filters.from));
        if (filters.to) params.set('to', String(filters.to));
        if (filters.page) params.set('page', String(filters.page));
        return `/alerts?${params.toString()}`;
      },
      providesTags: ['AlertList'],
    }),

    getAlert: builder.query<Alert, number>({
      query: (id) => `/alerts/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Alert', id }],
    }),

    acknowledgeAlert: builder.mutation<Alert, number>({
      query: (id) => ({ url: `/alerts/${id}/acknowledge`, method: 'POST' }),
      invalidatesTags: (_result, _error, id) => [{ type: 'Alert', id }, 'AlertList'],
    }),

    assignAlert: builder.mutation<Alert, { id: number } & AssignFormValues>({
      query: ({ id, ...body }) => ({
        url: `/alerts/${id}/assign`,
        method: 'POST',
        body: { assignee_id: body.assignee_id, note: body.note || undefined },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Alert', id }, 'AlertList'],
    }),

    resolveAlert: builder.mutation<Alert, { id: number } & ResolveFormValues>({
      query: ({ id, ...body }) => ({
        url: `/alerts/${id}/resolve`,
        method: 'POST',
        body: {
          resolution_type: body.resolution_type,
          root_cause: body.root_cause,
          action_taken: body.action_taken,
          preventive_measures: body.preventive_measures || undefined,
          time_spent_minutes: body.time_spent_minutes
            ? Number(body.time_spent_minutes)
            : undefined,
        },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Alert', id }, 'AlertList'],
    }),

    addNote: builder.mutation<Alert, { id: number; note: string }>({
      query: ({ id, note }) => ({
        url: `/alerts/${id}/notes`,
        method: 'POST',
        body: { note },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Alert', id }],
    }),

    dismissAlert: builder.mutation<Alert, { id: number; note?: string }>({
      query: ({ id, note }) => ({
        url: `/alerts/${id}/dismiss`,
        method: 'POST',
        body: { note },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Alert', id }, 'AlertList'],
    }),

    reopenAlert: builder.mutation<Alert, number>({
      query: (id) => ({ url: `/alerts/${id}/reopen`, method: 'POST' }),
      invalidatesTags: (_result, _error, id) => [{ type: 'Alert', id }, 'AlertList'],
    }),

    bulkAcknowledge: builder.mutation<{ results: unknown[] }, number[]>({
      query: (alert_ids) => ({
        url: '/alerts/bulk/acknowledge',
        method: 'POST',
        body: { alert_ids },
      }),
      invalidatesTags: ['AlertList'],
    }),

    bulkAssign: builder.mutation<
      { results: unknown[] },
      { alert_ids: number[]; assignee_id: string; note?: string }
    >({
      query: (body) => ({ url: '/alerts/bulk/assign', method: 'POST', body }),
      invalidatesTags: ['AlertList'],
    }),

    getAlertStats: builder.query<
      { by_severity: Record<string, Record<string, number>>; mttr_minutes: Record<string, number>; total_resolved: number },
      void
    >({
      query: () => '/alerts/stats',
    }),
  }),
});

export const {
  useGetAlertsQuery,
  useGetAlertQuery,
  useAcknowledgeAlertMutation,
  useAssignAlertMutation,
  useResolveAlertMutation,
  useAddNoteMutation,
  useDismissAlertMutation,
  useReopenAlertMutation,
  useBulkAcknowledgeMutation,
  useBulkAssignMutation,
  useGetAlertStatsQuery,
} = alertsApi;
