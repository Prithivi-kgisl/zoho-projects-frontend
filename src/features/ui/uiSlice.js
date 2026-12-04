import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  isSidebarCollapsed: false,
  isMobileSidebarOpen: false,
  quickCreateOpen: false,
  quickCreateType: 'task', // 'project', 'task', 'issue', 'timesheet', 'milestone'
  selectedProjectId: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.isSidebarCollapsed = !state.isSidebarCollapsed;
    },
    setSidebarCollapsed: (state, action) => {
      state.isSidebarCollapsed = action.payload;
    },
    toggleMobileSidebar: (state) => {
      state.isMobileSidebarOpen = !state.isMobileSidebarOpen;
    },
    setMobileSidebarOpen: (state, action) => {
      state.isMobileSidebarOpen = action.payload;
    },
    openQuickCreate: (state, action) => {
      state.quickCreateOpen = true;
      if (action.payload) {
        state.quickCreateType = action.payload;
      }
    },
    closeQuickCreate: (state) => {
      state.quickCreateOpen = false;
    },
    setSelectedProjectId: (state, action) => {
      state.selectedProjectId = action.payload;
    }
  }
});

export const {
  toggleSidebar,
  setSidebarCollapsed,
  toggleMobileSidebar,
  setMobileSidebarOpen,
  openQuickCreate,
  closeQuickCreate,
  setSelectedProjectId
} = uiSlice.actions;

export default uiSlice.reducer;
