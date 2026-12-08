import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Sparkles, Loader2, WifiOff } from 'lucide-react';
import { api } from '../api';
import { TactilePress3DCard } from '../components/MotionPrimitives';
import { FinoraLogo } from '../components/FinoraLogo';

export default function Auth() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [serverReady, setServerReady] = useState(false);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const { login, loginDemo } = useAuth();

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  useEffect(() => {
    let on = true;
    const ping = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      api
        .get('/status', { timeout: 5000 })
        .then(() => {
          if (on) {
            setServerReady(true);
            clearInterval(id);
          }
        })
        .catch(() => {});
    };
    ping();
    const id = setInterval(ping, 2500);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOffline) {
      setError('No internet connection detected. Reconnect and try again.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      window.location.href = '/';
    } catch (err: any) {
      setError(
        !err.response
          ? 'Cannot reach server. Check your internet connection.'
          : err.response?.data?.detail || 'Login failed. Please check your credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    if (isOffline) {
      setError('No internet connection detected. Reconnect before launching the demo.');
      return;
    }
    setError('');
    setDemoLoading(true);
    try {
      await loginDemo();
      window.location.href = '/';
    } catch (err: any) {
      setError(
        !err.response
          ? 'Network unreachable. Please check your internet connection.'
          : err.response?.data?.detail || 'Demo login failed (' + err.response?.status + ').'
      );
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <TactilePress3DCard className="max-w-md w-full">
        <div className="w-full space-y-6 bg-white p-8 rounded-xl shadow-lg border border-gray-100">
          <div className="text-center">
            <div className="flex justify-center mb-4">
              <FinoraLogo variant="lockup" theme="light" size="lg" />
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 mb-3">
              {isOffline ? (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-rose-400" /> Offline — No internet
                </>
              ) : serverReady ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Cloud server live
                </>
              ) : (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-amber-500" /> Waking up cloud server...
                </>
              )}
            </div>
            <h2 className="text-3xl font-extrabold text-gray-900">Sign in to Finora AI</h2>
          </div>

          <form className="space-y-5" onSubmit={handleSubmit}>
            {error && <div className="bg-red-50 p-4 rounded-md text-sm text-red-700">{error}</div>}
            <div className="space-y-4">
              <input
                type="email"
                required
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-md block w-full px-3 py-2 border border-gray-300 text-gray-900 focus:outline-none focus:ring-teal-500 focus:border-teal-500 sm:text-sm"
              />
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded-md block w-full px-3 py-2 border border-gray-300 text-gray-900 focus:outline-none focus:ring-teal-500 focus:border-teal-500 sm:text-sm pr-10"
                />
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end text-sm">
              <Link to="/forgot-password" className="font-medium text-teal-600 hover:text-teal-500">
                Forgot your password?
              </Link>
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.965 }}
              transition={{ type: 'spring', stiffness: 520, damping: 28 }}
              type="submit"
              disabled={loading || demoLoading}
              className="w-full py-2.5 px-4 text-sm font-medium rounded-md text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-75 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Signing in...' : 'Sign in'}</span>
            </motion.button>
          </form>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-gray-200" />
            <span className="flex-shrink mx-3 text-xs text-gray-400 uppercase">or</span>
            <div className="flex-grow border-t border-gray-200" />
          </div>

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.965 }}
            transition={{ type: 'spring', stiffness: 520, damping: 28 }}
            type="button"
            onClick={handleDemo}
            disabled={loading || demoLoading}
            className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-md text-white bg-slate-900 hover:bg-slate-800 transition-all cursor-pointer ${
              demoLoading ? 'ring-2 ring-teal-300/70 scale-[0.985] opacity-90' : ''
            }`}
          >
            {demoLoading ? (
              <Loader2 className="w-4 h-4 text-teal-300 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-teal-400" />
            )}
            <span>
              {demoLoading ? 'Launching Demo Workspace...' : 'Explore Live Demo (No Sign-Up)'}
            </span>
          </motion.button>

          <p className="text-center text-sm text-gray-600">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-medium text-teal-600 hover:text-teal-500">
              Sign up here
            </Link>
          </p>
        </div>
      </TactilePress3DCard>
    </div>
  );
}
