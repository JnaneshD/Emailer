import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { adminApi } from '@/api/client';
import { CATEGORIES, type AdminAnalytics, type Recognition } from '@/types';
import { formatDate, truncate } from '@/lib/utils';
import { useToast } from '@/contexts/ToastContext';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Legend,
} from 'recharts';

const CATEGORY_COLORS: Record<string, string> = {
  innovation: '#4F46E5',
  individual: '#059669',
  leadership: '#1D4ED8',
  team: '#D97706',
};

function StatCard({ label, value, icon, sub }: { label: string; value: number | string; icon: string; sub?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-border p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <span className="text-2xl">{icon}</span>
      </div>
      <p className="text-3xl font-bold text-foreground">{value.toLocaleString()}</p>
      <p className="text-sm font-medium text-foreground/70 mt-1">{label}</p>
      {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

export function AdminDashboard() {
  const { authenticated, loading: authLoading, logout, role } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [activity, setActivity] = useState<Recognition[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState(false);

  // Filters
  const [filterCategory, setFilterCategory] = useState('');
  const [filterSender, setFilterSender] = useState('');

  useEffect(() => {
    if (!authLoading && (!authenticated || role !== 'admin')) {
      navigate('/login', { replace: true });
    }
  }, [authLoading, authenticated, role, navigate]);

  useEffect(() => {
    if (!authenticated || role !== 'admin') return;
    Promise.all([
      adminApi.analytics(),
      adminApi.activity({ page_size: 50 }),
    ]).then(([a, act]) => {
      setAnalytics(a);
      setActivity(act);
    }).catch(e => showToast('error', e.message))
      .finally(() => setLoading(false));
  }, [authenticated, role]);

  const handleExport = async () => {
    setExportLoading(true);
    try {
      const res = await adminApi.exportCsv();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `recognitions_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      showToast('error', e.message);
    } finally {
      setExportLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  // Filtered activity
  const filteredActivity = activity.filter(r => {
    if (filterCategory && r.category !== filterCategory) return false;
    if (filterSender && !r.sender_email.toLowerCase().includes(filterSender.toLowerCase())) return false;
    return true;
  });

  // Category pie data
  const pieData = analytics
    ? Object.entries(analytics.stats.by_category).map(([key, val]) => ({
        name: CATEGORIES[key as keyof typeof CATEGORIES]?.label ?? key,
        value: val,
        color: CATEGORY_COLORS[key] ?? '#94a3b8',
      }))
    : [];

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-white">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-muted-foreground">Loading dashboard…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50">
      {/* Admin Nav */}
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">👑</span>
              <span className="font-bold text-sm tracking-tight">Admin Dashboard</span>
            </div>
            <div className="flex items-center gap-3">
              <a href="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">← Main App</a>
              <button onClick={handleLogout} className="text-sm text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg hover:bg-muted transition-colors">
                Sign out
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Recognition Analytics</h1>
            <p className="text-muted-foreground text-sm mt-1">Overview of all recognition activity.</p>
          </div>
          <button
            onClick={handleExport}
            disabled={exportLoading}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-border text-sm font-semibold shadow-sm hover:shadow-md hover:bg-muted/30 transition-all disabled:opacity-50"
          >
            {exportLoading ? '⏳ Exporting…' : '⬇️ Export CSV'}
          </button>
        </div>

        {/* Stat Cards */}
        {analytics && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Recognitions" value={analytics.stats.total} icon="📊" />
            <StatCard label="This Week" value={analytics.stats.this_week} icon="📅" sub="Last 7 days" />
            <StatCard label="This Month" value={analytics.stats.this_month} icon="📆" sub="Last 30 days" />
            <StatCard label="Unique Recipients" value={analytics.stats.unique_recipients} icon="👥" />
          </div>
        )}

        {/* Charts */}
        {analytics && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Line chart - Activity over time */}
            <div className="xl:col-span-2 bg-white rounded-2xl border border-border p-5 shadow-sm">
              <h2 className="font-semibold text-sm text-foreground mb-4">Recognitions Over Time (30 days)</h2>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={analytics.time_series} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={d => d.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#4F46E5" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Pie chart - Category breakdown */}
            <div className="bg-white rounded-2xl border border-border p-5 shadow-sm">
              <h2 className="font-semibold text-sm text-foreground mb-4">By Category</h2>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={80} dataKey="value" nameKey="name" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Bar chart - Top senders */}
            <div className="bg-white rounded-2xl border border-border p-5 shadow-sm">
              <h2 className="font-semibold text-sm text-foreground mb-4">Top Senders</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={analytics.top_senders.slice(0, 6)} layout="vertical" margin={{ left: 80 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="sender_name" tick={{ fontSize: 11 }} width={80} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1D4ED8" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Bar chart - Top recipients */}
            <div className="xl:col-span-2 bg-white rounded-2xl border border-border p-5 shadow-sm">
              <h2 className="font-semibold text-sm text-foreground mb-4">Top Recognized Employees</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={analytics.top_recipients.slice(0, 8)} margin={{ top: 5, right: 20, bottom: 20, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="recipient" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" tickFormatter={r => r.split('@')[0]} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {analytics.top_recipients.slice(0, 8).map((_, i) => (
                      <Cell key={i} fill={Object.values(CATEGORY_COLORS)[i % 4]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Activity Table */}
        <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="p-5 border-b border-border flex flex-wrap items-center gap-3">
            <h2 className="font-semibold text-sm text-foreground flex-1">Activity Log</h2>
            {/* Filters */}
            <select
              value={filterCategory}
              onChange={e => setFilterCategory(e.target.value)}
              className="text-sm border border-input rounded-lg px-3 py-1.5 bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">All categories</option>
              {Object.values(CATEGORIES).map(c => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Filter by sender…"
              value={filterSender}
              onChange={e => setFilterSender(e.target.value)}
              className="text-sm border border-input rounded-lg px-3 py-1.5 bg-background focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Category</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Sender</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Recipients</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Message</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredActivity.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground text-sm">
                      No activity found with current filters.
                    </td>
                  </tr>
                ) : (
                  filteredActivity.map(r => {
                    const cat = CATEGORIES[r.category];
                    return (
                      <tr key={r.id} className="border-b border-border/60 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-1.5">
                            <span>{cat?.badge}</span>
                            <span className="font-medium text-xs">{cat?.label}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-xs text-foreground">{r.sender_name}</div>
                          <div className="text-xs text-muted-foreground">{r.sender_email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {r.recipients.slice(0, 2).join(', ')}{r.recipients.length > 2 ? ` +${r.recipients.length - 2}` : ''}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground max-w-xs">
                          {truncate(r.message, 60)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`chip border text-xs ${
                            r.delivery_status === 'sent' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            r.delivery_status === 'failed' ? 'bg-red-50 text-red-700 border-red-200' :
                            'bg-yellow-50 text-yellow-700 border-yellow-200'
                          }`}>
                            {r.delivery_status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(r.created_at)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
