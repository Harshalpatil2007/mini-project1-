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
import { apiRequest } from '../api/client';
import {
  CATEGORY_INFO,
  type User,
  type UserDashboardData,
  type WasteCategory,
} from '../types';
import { CollectionRequests } from './CollectionRequests';
import { StatusText } from './StatusText';
import { WasteClassifier } from './WasteClassifier';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

type UserTab = 'overview' | 'classify' | 'requests';

interface UserDashboardProps {
  user: User;
  onBackToHome: () => void;
  onLogout: () => void;
}

export function UserDashboard({ user, onBackToHome, onLogout }: UserDashboardProps) {
  const [activeTab, setActiveTab] = useState<UserTab>('overview');
  const [dashboard, setDashboard] = useState<UserDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [prefill, setPrefill] = useState<{
    category: WasteCategory;
    weightKg: number;
    classificationId: number;
  } | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<UserDashboardData>('/api/waste/dashboard');
      setDashboard(data);
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const categoryLabels = dashboard?.categoryStats.map((c) => c.category.replace(' Waste', '')) || [];
  const categoryCounts = dashboard?.categoryStats.map((c) => c.count) || [];
  const categoryWeights = dashboard?.categoryStats.map((c) => c.weightKg) || [];
  const categoryColors =
    dashboard?.categoryStats.map((c) => CATEGORY_INFO[c.category].chartColor) || [];

  const hasChartData = categoryCounts.some((v) => v > 0);

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 shrink-0 flex flex-col justify-between">
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200">
            <button
              type="button"
              onClick={onBackToHome}
              className="font-display text-lg font-bold tracking-tight text-slate-900 flex items-center gap-2 cursor-pointer"
            >
              <i className="fa-solid fa-recycle text-emerald-700" aria-hidden="true" />
              <span>EcoSort</span>
            </button>
          </div>

          <nav aria-label="User Workspace Navigation" className="p-4 flex lg:flex-col gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <i className="fa-solid fa-chart-pie w-4 text-center" aria-hidden="true" />
              <span>Dashboard Overview</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('classify')}
              className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'classify'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <i className="fa-solid fa-camera w-4 text-center" aria-hidden="true" />
              <span>Classify Waste</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'requests'
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <i className="fa-solid fa-truck w-4 text-center" aria-hidden="true" />
              <span>Collection Requests</span>
            </button>
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-slate-200 space-y-3">
          <div className="px-2">
            <p className="text-sm font-semibold text-slate-900 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={onBackToHome}
              className="w-full px-3 py-2 text-left text-xs font-medium text-slate-600 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Return to Home Page
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="w-full px-3 py-2 text-left text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
          <div className="text-sm text-slate-500 truncate">
            <span>Citizen Workspace</span>
            <span className="mx-2">/</span>
            <span className="font-medium text-slate-900">
              {activeTab === 'overview'
                ? 'Overview'
                : activeTab === 'classify'
                ? 'Waste Classification'
                : 'Collection Requests'}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('classify')}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Classify New Item
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="lg:hidden px-3 py-2 text-xs font-medium text-rose-700 border border-rose-200 rounded-lg whitespace-nowrap cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto">
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Welcome back, {user.name}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Summary of your submitted waste classifications, pickup requests, and category metrics.
                </p>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Total Waste Submitted</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                    {loading ? '—' : `${dashboard?.summary.totalWasteKg ?? 0} kg`}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Across {dashboard?.summary.totalClassifications ?? 0} scans & pickups
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Total Collection Requests</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-2">
                    {loading ? '—' : dashboard?.summary.totalRequests ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Submitted pickup orders</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Pending Requests</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-amber-700 mt-2">
                    {loading ? '—' : dashboard?.summary.pendingRequests ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Awaiting or in collection</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Completed Requests</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-2">
                    {loading ? '—' : dashboard?.summary.completedRequests ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Verified recycled pickups</p>
                </div>
              </div>

              {/* Chart.js Analytics */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Waste Category Distribution
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    Combined item scans and collection requests
                  </p>
                  {hasChartData ? (
                    <div className="h-64 flex items-center justify-center">
                      <Doughnut
                        data={{
                          labels: categoryLabels,
                          datasets: [
                            {
                              data: categoryCounts,
                              backgroundColor: categoryColors,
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
                    <div className="h-64 flex flex-col items-center justify-center text-center px-4">
                      <p className="text-sm text-slate-500 mb-3">
                        No waste submissions logged yet. Classify an item or request a pickup to populate category charts.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('classify')}
                        className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg cursor-pointer"
                      >
                        Log First Waste Item
                      </button>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Submitted Weight by Category (kg)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    Estimated and collected weight across six waste streams
                  </p>
                  <div className="h-64">
                    <Bar
                      data={{
                        labels: categoryLabels,
                        datasets: [
                          {
                            label: 'Weight (kg)',
                            data: categoryWeights,
                            backgroundColor: categoryColors,
                            borderRadius: 6,
                          },
                        ],
                      }}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                          y: {
                            beginAtZero: true,
                            grid: { color: '#F1F5F9' },
                          },
                          x: {
                            grid: { display: false },
                          },
                        },
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Recent Collection Activities */}
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Recent Collection Activities
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('requests')}
                    className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Manage All Requests
                  </button>
                </div>

                {!dashboard || dashboard.recentActivities.length === 0 ? (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-sm text-slate-500">
                      You have no collection requests yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('requests')}
                      className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
                    >
                      Schedule First Pickup
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                          <th className="py-2.5 pr-4">Request</th>
                          <th className="py-2.5 px-4">Category</th>
                          <th className="py-2.5 px-4 text-right">Weight (kg)</th>
                          <th className="py-2.5 px-4">Scheduled Date</th>
                          <th className="py-2.5 pl-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {dashboard.recentActivities.map((act) => (
                          <tr key={act.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-500">
                              #{act.id}
                            </td>
                            <td className="py-3 px-4 font-medium text-slate-900">
                              {act.waste_category}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {act.weight_kg.toFixed(1)}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                              {act.preferred_date} · {act.time_slot}
                            </td>
                            <td className="py-3 pl-4">
                              <StatusText status={act.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'classify' && (
            <WasteClassifier
              onScheduleCollection={(itemPrefill) => {
                setPrefill(itemPrefill);
                setActiveTab('requests');
              }}
              onClassificationSaved={loadDashboard}
            />
          )}

          {activeTab === 'requests' && (
            <CollectionRequests
              user={user}
              prefill={prefill}
              onClearPrefill={() => setPrefill(null)}
              onRequestsChanged={loadDashboard}
            />
          )}
        </main>
      </div>
    </div>
  );
}
