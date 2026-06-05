import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_URL, API_TOKEN } from '@/lib/auth';
import type { Device } from '../types';

export const devicesApi = createApi({
  reducerPath: 'devicesApi',
  baseQuery: fetchBaseQuery({
    baseUrl: API_URL,
    prepareHeaders: (headers) => {
      headers.set('Authorization', `Bearer ${API_TOKEN}`);
      return headers;
    },
  }),
  tagTypes: ['Device'],
  endpoints: (builder) => ({
    getDevices: builder.query<Device[], void>({
      query: () => '/devices',
      providesTags: ['Device'],
    }),
    getDevice: builder.query<Device, string>({
      query: (id) => `/devices/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Device', id }],
    }),
  }),
});

export const { useGetDevicesQuery, useGetDeviceQuery } = devicesApi;
