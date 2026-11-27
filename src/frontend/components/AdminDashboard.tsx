import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { useCallback, useEffect, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import { apiRequest, ApiError, downloadAdminCsv } from '../api/client';
import {
  CATEGORY_INFO,
  type AdminOverviewData,
  type AdminUserRow,
  type CollectionRequest,
  type CollectionStatus,
  type ContactMessage,
  type User,
} from '../types';
import { StatusText } from './StatusText';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

type AdminTab = 'overview' | 'requests' | 'users' | 'messages';

interface AdminDashboardProps {
  user: User;
  onBackToHome: () => void;
  onLogout: () => void;
}

const ALL_STATUSES: CollectionStatus[] = [
  'Pending',
  'Scheduled',
  'In Progress',
  'Completed',
  'Cancelled',
];

export function AdminDashboard({ user, onBackToHome, onLogout }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [requests, setRequests] = useState<CollectionRequest[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [collectorEdits, setCollectorEdits] = useState<Record<number, string>>({});
  const [statusEdits, setStatusEdits] = useState<Record<number, CollectionStatus>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [ov, reqs, usrs, msgs] = await Promise.all([
        apiRequest<AdminOverviewData>('/api/admin/overview'),
        apiRequest<{ requests: CollectionRequest[] }>('/api/admin/requests'),
        apiRequest<{ users: AdminUserRow[] }>('/api/admin/users'),
        apiRequest<{ messages: ContactMessage[] }>('/api/admin/messages'),
      ]);
      setOverview(ov);
      setRequests(reqs.requests);
      setUsers(usrs.users);
      setMessages(msgs.messages);

      const cMap: Record<number, string> = {};
      const sMap: Record<number, CollectionStatus> = {};
      for (const r of reqs.requests) {
        cMap[r.id] = r.assigned_collector || '';
        sMap[r.id] = r.status;
      }
      setCollectorEdits(cMap);
      setStatusEdits(sMap);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin metrics.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleUpdateRequest(id: number) {
    setSavingId(id);
    setError('');
    try {
      await apiRequest(`/api/admin/requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: statusEdits[id],
          assignedCollector: collectorEdits[id] || '',
        }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update collection request.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleToggleUserStatus(target: AdminUserRow) {
    setError('');
    const nextStatus = target.status === 'active' ? 'suspended' : 'active';
    try {
      await apiRequest(`/api/admin/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to change user status.');
    }
  }

  async function handleMarkReviewed(id: number) {
    try {
      await apiRequest(`/api/admin/messages/${id}/review`, { method: 'PATCH' });
      await loadAll();
    } catch {
      // ignore
    }
  }

  const filteredRequests =
    statusFilter === 'All'
      ? requests
      : requests.filter((r) => r.status === statusFilter);

  const catLabels = overview?.categoryBreakdown.map((c) => c.category.replace(' Waste', '')) || [];
  const catKg = overview?.categoryBreakdown.map((c) => c.totalKg) || [];
  const catColors =
    overview?.categoryBreakdown.map((c) => CATEGORY_INFO[c.category].chartColor) || [];

  const statusLabels = overview?.statusBreakdown.map((s) => s.status) || [];
  const statusCounts = overview?.statusBreakdown.map((s) => s.count) || [];

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="no-print w-full lg:w-64 bg-slate-900 text-slate-200 shrink-0 flex flex-col justify-between">
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800">
            <button
              type="button"
              onClick={onBackToHome}
              className="font-display text-lg font-bold tracking-tight text-white flex items-center gap-2 cursor-pointer"
            >
              <i className="fa-solid fa-recycle text-emerald-400" aria-hidden="true" />
              <span>EcoSort Admin</span>
            </button>
          </div>

          <nav aria-label="Admin Navigation" className="p-4 flex lg:flex-col gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-chart-column w-4 text-center" aria-hidden="true" />
              <span>Analytics & Reports</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'requests'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-truck-ramp-box w-4 text-center" aria-hidden="true" />
              <span>Collection Requests</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'users'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <i className="fa-solid fa-users w-4 text-center" aria-hidden="true" />
              <span>Manage Users</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('messages')}
              className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'messages'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <i className="fa-regular fa-envelope w-4 text-center" aria-hidden="true" />
              <span>
                Inquiries ({overview?.totals.unreadMessages ?? 0})
              </span>
            </button>
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-slate-800 space-y-3">
          <div className="px-2">
            <p className="text-sm font-semibold text-white truncate">{user.name}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={onBackToHome}
              className="w-full px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              View Public Site
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="w-full px-3 py-2 text-left text-xs font-medium text-rose-400 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
          <div className="text-sm text-slate-500 truncate">
            <span>Municipal Admin Console</span>
            <span className="mx-2">/</span>
            <span className="font-medium text-slate-900">
              {activeTab === 'overview'
                ? 'Analytics & Reports'
                : activeTab === 'requests'
                ? 'Collection Dispatch'
                : activeTab === 'users'
                ? 'Registered Citizens'
                : 'Contact Inquiries'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadAdminCsv().catch(() => setError('CSV export failed.'))}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Export CSV Report
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Print Report
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto space-y-6">
          {error && (
            <div role="alert" className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  System-Wide Operations & Reports
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Live municipal waste diversion metrics across all registered households and pickup routes.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Registered Citizens</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                    {overview?.totals.totalUsers ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {overview?.totals.totalClassifications ?? 0} total AI/demo scans
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Total Collection Requests</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                    {overview?.totals.totalRequests ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {overview?.totals.activeRequests ?? 0} scheduled or in progress
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Pending Dispatch</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-amber-700 mt-2">
                    {overview?.totals.pendingRequests ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Awaiting crew assignment</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Verified Material Collected</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-2">
                    {(overview?.totals.totalCollectedKg ?? 0).toFixed(1)} kg
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {overview?.totals.completedRequests ?? 0} completed pickups
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Requested Weight by Waste Stream (kg)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    Active and completed municipal material volume
                  </p>
                  <div className="h-64">
                    <Bar
                      data={{
                        labels: catLabels,
                        datasets: [
                          {
                            label: 'Weight (kg)',
                            data: catKg,
                            backgroundColor: catColors,
                            borderRadius: 6,
                          },
                        ],
                      }}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                          y: { beginAtZero: true, grid: { color: '#F1F5F9' } },
                          x: { grid: { display: false } },
                        },
                      }}
                    />
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Collection Request Pipeline
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    Distribution by fulfillment stage
                  </p>
                  {statusCounts.length > 0 ? (
                    <div className="h-64">
                      <Doughnut
                        data={{
                          labels: statusLabels,
                          datasets: [
                            {
                              data: statusCounts,
                              backgroundColor: ['#D97706', '#0284C7', '#4F46E5', '#15803D', '#DC2626'],
                              borderWidth: 2,
                              borderColor: '#ffffff',
                            },
                          ],
                        }}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: {
                            legend: {
                              position: 'bottom',
                              labels: { boxWidth: 12, font: { size: 11 } },
                            },
                          },
                        }}
                      />
                    </div>
                  ) : (
                    <div className="h-64 flex items-center justify-center text-sm text-slate-500">
                      No collection requests recorded yet.
                    </div>
                  )}
                </div>
              </div>

              {/* Category Summary Table for Print & Audit */}
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-lg font-bold text-slate-900 mb-4">
                  Category Audit Summary
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                        <th className="py-2.5 pr-4">Waste Category</th>
                        <th className="py-2.5 px-4 text-right">AI/Demo Scans</th>
                        <th className="py-2.5 px-4 text-right">Pickup Requests</th>
                        <th className="py-2.5 pl-4 text-right">Total Weight (kg)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {overview?.categoryBreakdown.map((row) => (
                        <tr key={row.category}>
                          <td className="py-3 pr-4 font-medium text-slate-900">{row.category}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {row.scanCount}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {row.requestCount}
                          </td>
                          <td className="py-3 pl-4 text-right font-mono tabular-nums text-slate-900 font-semibold">
                            {row.totalKg.toFixed(1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'requests' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200">
                <div>
                  <h1 className="font-display text-xl font-bold text-slate-900">
                    Manage Collection Requests
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Update dispatch statuses and assign collection crews
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                  {['All', ...ALL_STATUSES].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === st
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredRequests.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No collection requests found for this status filter.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                        <th className="py-2.5 pr-3">ID</th>
                        <th className="py-2.5 px-3">Citizen & Address</th>
                        <th className="py-2.5 px-3">Waste & Weight</th>
                        <th className="py-2.5 px-3">Current Status</th>
                        <th className="py-2.5 px-3">Update Status</th>
                        <th className="py-2.5 px-3">Assigned Crew</th>
                        <th className="py-2.5 pl-3 text-right">Save</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredRequests.map((req) => (
                        <tr key={req.id} className="hover:bg-slate-50/60">
                          <td className="py-3 pr-3 font-mono tabular-nums text-xs text-slate-500">
                            #{req.id}
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-medium text-slate-900">{req.user_name}</p>
                            <p className="text-xs text-slate-500 truncate max-w-[200px]">
                              {req.pickup_address}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="text-slate-900">{req.waste_category}</p>
                            <p className="font-mono tabular-nums text-xs text-slate-500">
                              {req.weight_kg.toFixed(1)} kg · {req.preferred_date}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <StatusText status={req.status} />
                          </td>
                          <td className="py-3 px-3">
                            <select
                              aria-label={`Status for request ${req.id}`}
                              value={statusEdits[req.id] || req.status}
                              onChange={(e) =>
                                setStatusEdits((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value as CollectionStatus,
                                }))
                              }
                              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                            >
                              {ALL_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="text"
                              aria-label={`Collector crew for request ${req.id}`}
                              value={collectorEdits[req.id] ?? ''}
                              onChange={(e) =>
                                setCollectorEdits((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.value,
                                }))
                              }
                              placeholder="Crew A / Truck 04"
                              className="w-36 px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                            />
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <button
                              type="button"
                              disabled={savingId === req.id}
                              onClick={() => handleUpdateRequest(req.id)}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-md cursor-pointer whitespace-nowrap"
                            >
                              {savingId === req.id ? 'Saving...' : 'Update'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'users' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900">
                  Manage Registered Users
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Review citizen participation, total submitted weights, and account access
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 pr-3">Name & Email</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3 text-right">Scans</th>
                      <th className="py-2.5 px-3 text-right">Requests</th>
                      <th className="py-2.5 px-3 text-right">Total kg</th>
                      <th className="py-2.5 px-3">Account</th>
                      <th className="py-2.5 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3">
                          <p className="font-medium text-slate-900">{u.name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </td>
                        <td className="py-3 px-3 text-xs font-medium text-slate-700 capitalize">
                          {u.role}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                          {u.classification_count}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                          {u.request_count}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                          {u.total_weight_kg.toFixed(1)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`text-xs font-semibold ${
                              u.status === 'active' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {u.status === 'active' ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          {u.id === user.id ? (
                            <span className="text-xs text-slate-400">Current Admin</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleUserStatus(u)}
                              className={`text-xs font-medium hover:underline cursor-pointer whitespace-nowrap ${
                                u.status === 'active' ? 'text-rose-700' : 'text-emerald-700'
                              }`}
                            >
                              {u.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'messages' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900">
                  Contact Inquiries
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Messages submitted through the public Contact Municipal Desk form
                </p>
              </div>

              {messages.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No contact messages received yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {messages.map((m) => (
                    <div key={m.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs text-slate-500">
                          {m.name} · {m.email} · {m.created_at}
                        </p>
                        <h3 className="font-display font-semibold text-slate-900">
                          {m.subject}
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed">{m.message}</p>
                      </div>
                      <div className="shrink-0">
                        {m.status === 'New' ? (
                          <button
                            type="button"
                            onClick={() => handleMarkReviewed(m.id)}
                            className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md cursor-pointer whitespace-nowrap"
                          >
                            Mark Reviewed
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">Reviewed</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
