import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface SelectionState {
  selectedIds: number[];
}

const initialState: SelectionState = { selectedIds: [] };

const selectionSlice = createSlice({
  name: 'selection',
  initialState,
  reducers: {
    toggleSelection: (state, action: PayloadAction<number>) => {
      const idx = state.selectedIds.indexOf(action.payload);
      if (idx >= 0) state.selectedIds.splice(idx, 1);
      else state.selectedIds.push(action.payload);
    },
    selectAll: (state, action: PayloadAction<number[]>) => {
      state.selectedIds = action.payload;
    },
    clearSelection: (state) => {
      state.selectedIds = [];
    },
  },
});

export const { toggleSelection, selectAll, clearSelection } = selectionSlice.actions;
export default selectionSlice.reducer;
