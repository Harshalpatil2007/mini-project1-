import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../api/client';
import {
  WASTE_CATEGORIES,
  type CollectionRequest,
  type CollectionStatus,
  type User,
  type WasteCategory,
} from '../types';
import { StatusText } from './StatusText';

interface CollectionRequestsProps {
  user: User;
  prefill?: {
    category: WasteCategory;
    weightKg: number;
    classificationId: number;
  } | null;
  onClearPrefill: () => void;
  onRequestsChanged: () => void;
}

const TIME_SLOTS = [
  '08:00 AM – 11:00 AM',
  '11:00 AM – 02:00 PM',
  '02:00 PM – 05:00 PM',
  '05:00 PM – 07:00 PM',
];

export function CollectionRequests({
  user,
  prefill,
  onClearPrefill,
  onRequestsChanged,
}: CollectionRequestsProps) {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [wasteCategory, setWasteCategory] = useState<WasteCategory>(
    prefill?.category || 'Plastic Waste'
  );
  const [weightKg, setWeightKg] = useState<string>(
    prefill?.weightKg ? String(prefill.weightKg) : '2.0'
  );
  const [pickupAddress, setPickupAddress] = useState<string>(user.address || '');
  const [preferredDate, setPreferredDate] = useState<string>(tomorrow);
  const [timeSlot, setTimeSlot] = useState<string>(TIME_SLOTS[0]);
  const [notes, setNotes] = useState<string>('');
  const [classificationId, setClassificationId] = useState<number | null>(
    prefill?.classificationId || null
  );

  const [requests, setRequests] = useState<CollectionRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (prefill) {
      setWasteCategory(prefill.category);
      setWeightKg(String(prefill.weightKg));
      setClassificationId(prefill.classificationId);
    }
  }, [prefill]);

  async function loadRequests() {
    setLoading(true);
    try {
      const data = await apiRequest<{ requests: CollectionRequest[] }>('/api/collections');
      setRequests(data.requests);
    } catch {
      setError('Failed to load collection requests.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      await apiRequest('/api/collections', {
        method: 'POST',
        body: JSON.stringify({
          wasteCategory,
          weightKg: Number(weightKg),
          pickupAddress,
          preferredDate,
          timeSlot,
          notes,
          classificationId,
        }),
      });
      setSuccessMsg('Collection request submitted and queued for municipal scheduling.');
      setNotes('');
      setClassificationId(null);
      onClearPrefill();
      await loadRequests();
      onRequestsChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(id: number) {
    setError('');
    try {
      await apiRequest(`/api/collections/${id}/cancel`, { method: 'PATCH' });
      await loadRequests();
      onRequestsChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to cancel request.');
    }
  }

  const filteredRequests =
    statusFilter === 'All'
      ? requests
      : requests.filter((r) => r.status === (statusFilter as CollectionStatus));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Waste Collection Requests
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Submit a doorstep waste pickup request and track dispatch progress in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* New Request Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Schedule New Pickup
            </h2>
            {classificationId && (
              <span className="text-xs font-medium text-emerald-700">
                Linked to Scan #{classificationId}
              </span>
            )}
          </div>

          {error && (
            <div role="alert" className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}
          {successMsg && (
            <div role="status" className="p-3 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">
              {successMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-category" className="block text-sm font-medium text-slate-700 mb-1">
                Waste Category
              </label>
              <select
                id="req-category"
                value={wasteCategory}
                onChange={(e) => setWasteCategory(e.target.value as WasteCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {WASTE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="req-weight" className="block text-sm font-medium text-slate-700 mb-1">
                Estimated Weight (kg)
              </label>
              <input
                id="req-weight"
                type="number"
                step="0.1"
                min="0.1"
                max="10000"
                required
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="req-address" className="block text-sm font-medium text-slate-700 mb-1">
              Pickup Address
            </label>
            <input
              id="req-address"
              type="text"
              required
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="House 42, Sector 7, Green Avenue"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-date" className="block text-sm font-medium text-slate-700 mb-1">
                Preferred Date
              </label>
              <input
                id="req-date"
                type="date"
                required
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
            <div>
              <label htmlFor="req-slot" className="block text-sm font-medium text-slate-700 mb-1">
                Time Slot
              </label>
              <select
                id="req-slot"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="req-notes" className="block text-sm font-medium text-slate-700 mb-1">
              Handling Notes (Optional)
            </label>
            <textarea
              id="req-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Gate instructions or hazardous battery notice"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {submitting ? 'Submitting Request...' : 'Submit Collection Request'}
          </button>
        </form>

        {/* Request Tracking Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <h2 className="font-display text-lg font-bold text-slate-900">
              My Pickup History
            </h2>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {['All', 'Pending', 'Scheduled', 'In Progress', 'Completed'].map((st) => (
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

          {loading ? (
            <div className="space-y-3 py-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-11 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No collection requests match the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 pr-3">ID</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Weight</th>
                    <th className="py-2.5 px-3">Pickup Date</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono tabular-nums text-xs text-slate-500">
                        #{req.id}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-900">{req.waste_category}</p>
                        <p className="text-xs text-slate-500 truncate max-w-[180px]">
                          {req.pickup_address}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {req.weight_kg.toFixed(1)} kg
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-mono tabular-nums text-xs text-slate-800">
                          {req.preferred_date}
                        </p>
                        <p className="text-xs text-slate-500">{req.time_slot}</p>
                      </td>
                      <td className="py-3 px-3">
                        <StatusText status={req.status} />
                        {req.assigned_collector && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            Crew: {req.assigned_collector}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {req.status === 'Pending' ? (
                          <button
                            type="button"
                            onClick={() => handleCancel(req.id)}
                            className="text-xs font-medium text-rose-700 hover:underline cursor-pointer whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
