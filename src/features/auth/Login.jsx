import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { loginStart, loginSuccess, loginFailure } from './authSlice';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Briefcase, Lock, Mail, ShieldCheck, UserCheck } from 'lucide-react';

export const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const { loading, error, isAuthenticated } = useSelector((state) => state.auth);

  React.useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const demoAccounts = [
    { label: 'Admin', email: 'admin@projecthub.com', pass: 'admin123', role: 'Super Admin' },
    { label: 'Project Mgr', email: 'pm@projecthub.com', pass: 'password123', role: 'Project Manager' },
    { label: 'Tech Lead', email: 'lead@projecthub.com', pass: 'password123', role: 'Team Lead' },
    { label: 'Developer', email: 'dev@projecthub.com', pass: 'password123', role: 'Employee' },
    { label: 'QA Tester', email: 'qa@projecthub.com', pass: 'password123', role: 'QA Tester' },
  ];

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    if (loading) return;
    dispatch(loginStart());

    try {
      // Clear any prior stale tokens before issuing a new login
      localStorage.removeItem('projecthub_token');
      localStorage.removeItem('projecthub_user');
      delete api.defaults.headers.common['Authorization'];

      const res = await api.post('/auth/login', { email, password });
      if (res?.token) {
        api.defaults.headers.common['Authorization'] = `Bearer ${res.token}`;
      }
      dispatch(loginSuccess(res));

      const origin = location.state?.from?.pathname || '/dashboard';
      navigate(origin, { replace: true });
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Login failed');
      dispatch(loginFailure(errMsg));
    }
  };

  const selectDemoAccount = (acc) => {
    setEmail(acc.email);
    setPassword(acc.pass);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-brand-600 text-white shadow-md mb-3">
          <Briefcase className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">
          Project<span className="text-brand-600">Hub</span>
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Enterprise Project Management & Collaboration Platform
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-lg sm:px-10">
          <form className="space-y-4" onSubmit={handleLogin}>
            {error && (
              <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Corporate Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@projecthub.com"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-brand-600 hover:text-brand-700 font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full mt-2"
              size="md"
              isLoading={loading}
            >
              Sign In to ProjectHub
            </Button>
          </form>

          {/* Quick Demo Accounts Selection */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-2.5">
              <UserCheck className="w-4 h-4 text-brand-600" />
              <span>Select Demo Role to Test Instantly:</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => selectDemoAccount(acc)}
                  className={`text-left p-2 rounded border text-[11px] transition-all ${
                    email === acc.email
                      ? 'border-brand-500 bg-brand-50 text-brand-900 font-semibold ring-1 ring-brand-500'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="font-medium truncate">{acc.label}</div>
                  <div className="text-[10px] text-slate-400 truncate">{acc.role}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] text-slate-400">
          ProjectHub Enterprise v1.0 • Protected by JWT & Role-Based Access Control
        </p>
      </div>
    </div>
  );
};
