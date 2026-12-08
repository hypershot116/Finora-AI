import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../api';
import {
  ShieldCheck,
  Crown,
  CheckCircle,
  XCircle,
  Clock,
  ArrowLeft,
  Users,
  Search,
} from 'lucide-react';
import { StatsCard, NavPillIndicator, SNAPPY_EASE } from '../components/MotionPrimitives';
import { FinoraLogoMark } from '../components/FinoraLogo';

interface UserData {
  id: number;
  name: string | null;
  email: string;
  is_active: boolean;
  is_admin: boolean;
  is_master_admin: boolean;
  has_pending_otp: boolean;
  created_at: string;
}

interface CurrentUser {
  id: number;
  email: string;
  name: string | null;
  is_admin: boolean;
  is_master_admin: boolean;
}

type ModerationFilter = 'ALL' | 'ACTIVE' | 'PENDING' | 'ADMINS' | 'DEACTIVATED';

export const AdminDashboard: React.FC = () => {
  const [users, setUsers] = useState<UserData[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState('');
  const [actionBanner, setActionBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<ModerationFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      const [meRes, usersRes] = await Promise.all([
        api.get('/me'),
        api.get('/admin/users'),
      ]);
      setCurrentUser(meRes.data);
      setUsers(usersRes.data);
      setError('');
    } catch (err: any) {
      if (err.response?.status === 403) {
        setError('Access Denied: You do not have admin privileges.');
      } else {
        setError('Failed to load users. Check backend connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const toggleUserStatus = async (target: UserData) => {
    setActionBanner(null);
    const nextStatus = !target.is_active;

    try {
      await api.put(`/admin/users/${target.id}/status`, { is_active: nextStatus });
      setUsers((prev) =>
        prev.map((u) =>
          u.id === target.id
            ? { ...u, is_active: nextStatus, has_pending_otp: nextStatus ? false : u.has_pending_otp }
            : u
        )
      );
      setActionBanner({
        type: 'success',
        text: `${target.email} has been ${nextStatus ? 'activated' : 'deactivated'}.`,
      });
    } catch (err: any) {
      setActionBanner({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to update user status.',
      });
    }
  };

  const toggleAdminRole = async (target: UserData) => {
    setActionBanner(null);
    const nextAdminState = !target.is_admin;

    try {
      const res = await api.put(`/admin/users/${target.id}/role`, { is_admin: nextAdminState });
      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, is_admin: nextAdminState } : u))
      );
      setActionBanner({
        type: 'success',
        text: res.data.message,
      });
    } catch (err: any) {
      setActionBanner({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to update user role.',
      });
    }
  };

  const isMaster = Boolean(currentUser?.is_master_admin);
  const activeCount = users.filter((u) => u.is_active).length;
  const pendingOtpCount = users.filter((u) => !u.is_active && u.has_pending_otp).length;
  const adminCount = users.filter((u) => u.is_admin || u.is_master_admin).length;

  const filteredUsers = users.filter((u) => {
    if (statusFilter === 'ACTIVE' && !u.is_active) return false;
    if (statusFilter === 'PENDING' && (u.is_active || !u.has_pending_otp)) return false;
    if (statusFilter === 'ADMINS' && !u.is_admin && !u.is_master_admin) return false;
    if (statusFilter === 'DEACTIVATED' && (u.is_active || u.has_pending_otp)) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const nameMatch = (u.name || '').toLowerCase().includes(q);
      const emailMatch = u.email.toLowerCase().includes(q);
      if (!nameMatch && !emailMatch) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="liquid-light-workspace rounded-3xl p-5 sm:p-8">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-900/10">
          <div>
            <Link
              to="/"
              className="text-xs font-bold text-teal-700 hover:text-teal-900 transition-colors inline-flex items-center mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Back to Finora AI Workspace
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-3">
              <FinoraLogoMark className="w-8 h-8" />
              <span>Finora AI Moderation &amp; RBAC</span>
            </h1>
          </div>

          {currentUser && (
            <span
              className={`inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-bold border self-start sm:self-auto ${
                isMaster
                  ? 'bg-amber-500/15 text-amber-800 border-amber-500/25'
                  : 'bg-teal-500/15 text-teal-800 border-teal-500/25'
              }`}
            >
              {isMaster ? (
                <>
                  <Crown className="w-3.5 h-3.5 mr-1.5 text-amber-600" /> Master Admin Mode
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-teal-700" /> Admin Mode
                </>
              )}
            </span>
          )}
        </div>

        {/* KPI Summary Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatsCard
            title="Total Accounts"
            value={String(users.length)}
            subtitle="Registered platform users"
            icon={Users}
            accentClass="bg-teal-500/12 text-teal-700 border-teal-500/20"
          />
          <StatsCard
            title="Active Users"
            value={String(activeCount)}
            subtitle="Verified & permitted"
            icon={CheckCircle}
            trend="up"
            accentClass="bg-emerald-500/12 text-emerald-700 border-emerald-500/20"
          />
          <StatsCard
            title="Pending OTP"
            value={String(pendingOtpCount)}
            subtitle="Awaiting email activation"
            icon={Clock}
            accentClass="bg-amber-500/12 text-amber-700 border-amber-500/20"
          />
          <StatsCard
            title="Privileged Staff"
            value={String(adminCount)}
            subtitle="Admins & Master Admins"
            icon={Crown}
            accentClass="bg-indigo-500/12 text-indigo-700 border-indigo-500/20"
          />
        </div>

        {actionBanner && (
          <div
            className={`mb-6 p-4 rounded-2xl text-xs font-bold border flex items-center justify-between ${
              actionBanner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <span>{actionBanner.text}</span>
            <button
              onClick={() => setActionBanner(null)}
              className="text-xs font-bold opacity-75 hover:opacity-100 ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {error ? (
          <div className="glass-card border-rose-200 text-rose-800 p-8 rounded-2xl text-center">
            <h2 className="text-lg font-bold mb-2">Unauthorized Access</h2>
            <p className="text-sm text-slate-600">{error}</p>
            <button
              onClick={() => navigate('/')}
              className="mt-4 px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-bold hover:bg-rose-700 transition-colors cursor-pointer"
            >
              Return Home
            </button>
          </div>
        ) : (
          <>
            {/* iOS Liquid Glass Filter Pills & Search Toolbar */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 mb-6">
              <div className="ios-liquid-glass-bar flex flex-wrap gap-1 p-1.5 rounded-full">
                {(
                  [
                    { id: 'ALL', label: `All (${users.length})` },
                    { id: 'ACTIVE', label: `Active (${activeCount})` },
                    { id: 'PENDING', label: `Pending OTP (${pendingOtpCount})` },
                    { id: 'ADMINS', label: `Admins (${adminCount})` },
                    { id: 'DEACTIVATED', label: 'Deactivated' },
                  ] as { id: ModerationFilter; label: string }[]
                ).map((pill) => {
                  const active = statusFilter === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setStatusFilter(pill.id)}
                      className={`relative isolate px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        active ? '!text-white' : '!text-slate-700 hover:!text-slate-950'
                      }`}
                    >
                      {active && (
                        <NavPillIndicator
                          layoutId="adminModerationFilterPill"
                          className="ios-liquid-glass-pill rounded-full"
                        />
                      )}
                      <span className="relative z-10">{pill.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs font-medium rounded-full outline-none focus:ring-2 focus:ring-teal-500/40"
                />
              </div>
            </div>

            {/* V2 Moderation Card Grid */}
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-600">Loading user directory...</div>
            ) : !filteredUsers.length ? (
              <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-500">
                No accounts match the selected filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredUsers.map((user) => {
                  const isSelf = currentUser?.id === user.id;
                  const canModifyStatus =
                    !isSelf && !user.is_master_admin && (!user.is_admin || isMaster);
                  const canModifyRole = isMaster && !isSelf && !user.is_master_admin;
                  const initials = (user.name || user.email).slice(0, 2).toUpperCase();

                  return (
                    <motion.div
                      key={user.id}
                      whileHover={{ y: -3 }}
                      transition={{ duration: 0.11, ease: SNAPPY_EASE }}
                      className="glass-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-teal-600/12 border border-teal-600/20 flex items-center justify-center text-xs font-extrabold text-teal-800 shrink-0">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-bold text-sm text-slate-900 truncate">
                                  {user.name || 'Unnamed User'}
                                </p>
                                <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                                  #{user.id}
                                </span>
                              </div>
                              <p className="text-xs font-medium text-slate-500 truncate">{user.email}</p>
                            </div>
                          </div>
                        </div>

                        {/* Role & Status Badges */}
                        <div className="flex flex-wrap items-center gap-2">
                          {user.is_master_admin ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-800 border border-amber-500/25">
                              <Crown className="w-3 h-3 mr-1 text-amber-600" /> Master Admin
                            </span>
                          ) : user.is_admin ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/15 text-indigo-800 border border-indigo-500/25">
                              Admin
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-900/5 text-slate-700 border border-slate-900/10">
                              User
                            </span>
                          )}

                          {user.is_active ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-800 border border-emerald-500/25">
                              <CheckCircle className="w-3 h-3 mr-1 text-emerald-600" /> Active
                            </span>
                          ) : user.has_pending_otp ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-800 border border-amber-500/25">
                              <Clock className="w-3 h-3 mr-1 text-amber-600" /> Pending OTP
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-800 border border-rose-500/25">
                              <XCircle className="w-3 h-3 mr-1 text-rose-600" /> Deactivated
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="pt-3 border-t border-slate-900/10 flex items-center justify-end gap-2">
                        {user.is_master_admin ? (
                          <span className="text-[11px] text-slate-400 italic">Protected Root Account</span>
                        ) : (
                          <>
                            {canModifyRole && (
                              <button
                                onClick={() => toggleAdminRole(user)}
                                disabled={!user.is_admin && !user.is_active}
                                title={
                                  !user.is_admin && !user.is_active
                                    ? 'Activate user before promoting to Admin'
                                    : ''
                                }
                                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                                  !user.is_admin && !user.is_active
                                    ? 'bg-slate-900/5 text-slate-400 cursor-not-allowed'
                                    : user.is_admin
                                    ? 'bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 border border-amber-500/25 cursor-pointer'
                                    : 'bg-indigo-500/15 text-indigo-800 hover:bg-indigo-500/25 border border-indigo-500/25 cursor-pointer'
                                }`}
                              >
                                {user.is_admin ? 'Revoke Admin' : 'Make Admin'}
                              </button>
                            )}

                            <button
                              onClick={() => toggleUserStatus(user)}
                              disabled={!canModifyStatus}
                              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                                !canModifyStatus
                                  ? 'bg-slate-900/5 text-slate-400 cursor-not-allowed'
                                  : user.is_active
                                  ? 'bg-rose-600 text-white hover:bg-rose-700 cursor-pointer shadow-sm'
                                  : 'bg-teal-700 text-white hover:bg-teal-800 cursor-pointer shadow-sm'
                              }`}
                            >
                              {user.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
