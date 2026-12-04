import { createSlice } from '@reduxjs/toolkit';

const storedUser = localStorage.getItem('projecthub_user');
const storedToken = localStorage.getItem('projecthub_token');

const initialState = {
  user: storedUser ? JSON.parse(storedUser) : null,
  token: storedToken || null,
  isAuthenticated: !!storedToken,
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginStart: (state) => {
      state.loading = true;
      state.error = null;
    },
    loginSuccess: (state, action) => {
      state.loading = false;
      state.isAuthenticated = true;
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.error = null;
      localStorage.setItem('projecthub_token', action.payload.token);
      localStorage.setItem('projecthub_user', JSON.stringify(action.payload.user));
    },
    loginFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    updateProfile: (state, action) => {
      state.user = { ...state.user, ...action.payload };
      localStorage.setItem('projecthub_user', JSON.stringify(state.user));
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.error = null;
      localStorage.removeItem('projecthub_token');
      localStorage.removeItem('projecthub_user');
    },
  },
});

export const { loginStart, loginSuccess, loginFailure, updateProfile, logout } = authSlice.actions;

export default authSlice.reducer;
