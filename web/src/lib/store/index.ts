'use client';
import { configureStore } from '@reduxjs/toolkit';
import { alertsApi } from '@/features/alerts/api/alertsApi';
import { devicesApi } from '@/features/alerts/api/devicesApi';
import { usersApi } from '@/features/alerts/api/usersApi';
import alertFiltersReducer from '@/features/alerts/slices/filtersSlice';
import selectionReducer from '@/features/alerts/slices/selectionSlice';

export const store = configureStore({
  reducer: {
    [alertsApi.reducerPath]: alertsApi.reducer,
    [devicesApi.reducerPath]: devicesApi.reducer,
    [usersApi.reducerPath]: usersApi.reducer,
    alertFilters: alertFiltersReducer,
    selection: selectionReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .concat(alertsApi.middleware)
      .concat(devicesApi.middleware)
      .concat(usersApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
