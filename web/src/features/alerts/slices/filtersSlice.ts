import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { AlertFilters, AlertSeverity, AlertStatus } from '../types';

export type SortField = 'severity' | 'triggered_at' | 'status';
export type SortDir = 'asc' | 'desc';

interface FiltersState extends AlertFilters {
  page: number;
  sortField: SortField;
  sortDir: SortDir;
}

const initialState: FiltersState = {
  page: 1,
  sortField: 'severity',
  sortDir: 'desc',
};

const filtersSlice = createSlice({
  name: 'alertFilters',
  initialState,
  reducers: {
    setFilter: (state, action: PayloadAction<Partial<AlertFilters>>) => {
      Object.assign(state, action.payload, { page: 1 });
    },
    setSeverity: (state, action: PayloadAction<AlertSeverity | undefined>) => {
      state.severity = action.payload;
      state.page = 1;
    },
    setStatus: (state, action: PayloadAction<AlertStatus[] | undefined>) => {
      state.status = action.payload;
      state.page = 1;
    },
    setDeviceId: (state, action: PayloadAction<string | undefined>) => {
      state.device_id = action.payload;
      state.page = 1;
    },
    setSearch: (state, action: PayloadAction<string | undefined>) => {
      state.q = action.payload;
      state.page = 1;
    },
    setPage: (state, action: PayloadAction<number>) => {
      state.page = action.payload;
    },
    setSort: (state, action: PayloadAction<SortField>) => {
      if (state.sortField === action.payload) {
        state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortField = action.payload;
        state.sortDir = 'desc';
      }
      state.page = 1;
    },
    clearFilters: () => initialState,
  },
});

export const { setFilter, setSeverity, setStatus, setDeviceId, setSearch, setPage, setSort, clearFilters } =
  filtersSlice.actions;
export default filtersSlice.reducer;
