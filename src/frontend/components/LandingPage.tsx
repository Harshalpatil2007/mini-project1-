import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../api/client';
import { CATEGORY_INFO, WASTE_CATEGORIES, type User } from '../types';
import type { AuthMode } from './AuthModal';

interface LandingPageProps {
  user: User | null;
  onOpenAuth: (mode: AuthMode) => void;
  onNavigateWorkspace: () => void;
}

interface PublicSummary {
  totalScans: number;
  completedPickups: number;
  recycledKg: number;
}

const FEATURED_CATEGORY_IMAGES: Partial<Record<(typeof WASTE_CATEGORIES)[number], string>> = {
  'Organic Waste': '/src/assets/images/waste_organic_compost_1795773156376.jpg',
  'Plastic Waste': '/src/assets/images/waste_plastic_bottles_1795773156243.jpg',
  'Electronic Waste': '/src/assets/images/waste_ewaste_electronics_1795773155937.jpg',
};

export function LandingPage({
  user,
  onOpenAuth,
  onNavigateWorkspace,
}: LandingPageProps) {
  const [summary, setSummary] = useState<PublicSummary>({
    totalScans: 0,
    completedPickups: 0,
    recycledKg: 0,
  });
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedCards, setFailedCards] = useState<Record<string, boolean>>({});

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState('');
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    apiRequest<PublicSummary>('/api/public/summary')
      .then(setSummary)
      .catch(() => {});
  }, []);

  async function handleContactSubmit(e: FormEvent) {
    e.preventDefault();
    setContactError('');
    setContactSent(false);
    setContactLoading(true);
    try {
      await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          subject: contactSubject,
          message: contactMessage,
        }),
      });
      setContactSent(true);
      setContactName('');
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactError(
        err instanceof ApiError ? err.message : 'Unable to send message right now.'
      );
    } finally {
      setContactLoading(false);
    }
  }

  return (
    <div id="top" className="min-h-screen bg-[#F8FAF9] text-slate-900">
      {/* Hero Section */}
      <section className="relative bg-slate-950 text-white overflow-hidden">
        <div className="relative min-h-[560px] lg:min-h-[620px] max-w-7xl mx-auto px-6 py-16 lg:py-24 flex items-center">
          <div className="absolute inset-0">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/hero_waste_sorting_1795773155594.jpg"
                alt="Modern sunlit municipal waste sorting and recycling facility"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950" />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-slate-950/35" />
          </div>

          <div className="relative z-10 max-w-2xl space-y-6">
            <p className="text-xs font-medium tracking-wide text-emerald-300">
              Smart Waste Management System · Municipal Recovery & Citizen Portal
            </p>
            <h1
              className="font-display font-bold tracking-tight text-white leading-[1.08]"
              style={{
                fontSize: 'clamp(2.25rem, 4vw, 3.75rem)',
                textWrap: 'balance',
              }}
            >
              Classify waste accurately. Schedule pickups without friction.
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
              EcoSort connects households and municipal collection teams through image-based waste segregation, doorstep pickup tracking, and live material recovery analytics.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {user ? (
                <button
                  type="button"
                  onClick={onNavigateWorkspace}
                  className="px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {user.role === 'admin' ? 'Go to Admin Console' : 'Go to My Dashboard'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Register Citizen Account
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="px-5 py-3 text-sm font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Citizen Login
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('admin')}
                    className="px-5 py-3 text-sm font-medium text-slate-200 border border-white/30 hover:bg-white/10 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Admin Login
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Platform Strip */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="pt-2 lg:pt-0 lg:pr-6">
            <p className="text-xs font-medium text-slate-500">Classified Waste Streams</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
              6 Categories
            </p>
            <p className="text-xs text-slate-500 mt-1">Organic, plastic, paper, metal, glass, e-waste</p>
          </div>
          <div className="pt-2 lg:pt-0 lg:px-6">
            <p className="text-xs font-medium text-slate-500">Waste Items Classified</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
              {summary.totalScans} Scans
            </p>
            <p className="text-xs text-slate-500 mt-1">Stored in persistent SQLite ledger</p>
          </div>
          <div className="pt-4 lg:pt-0 lg:px-6">
            <p className="text-xs font-medium text-slate-500">Completed Pickups</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
              {summary.completedPickups} Requests
            </p>
            <p className="text-xs text-slate-500 mt-1">Verified by municipal dispatch</p>
          </div>
          <div className="pt-4 lg:pt-0 lg:pl-6">
            <p className="text-xs font-medium text-slate-500">Verified Material Diverted</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
              {summary.recycledKg.toFixed(1)} kg
            </p>
            <p className="text-xs text-slate-500 mt-1">Diverted from municipal landfills</p>
          </div>
        </div>
      </section>

      {/* About the Project */}
      <section id="about" className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              About the Project
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Closing the gap between household sorting and municipal recovery
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-5 text-slate-600 leading-relaxed">
            <p>
              Unsegregated municipal solid waste contaminates recyclable paper and polymers, leaks hazardous heavy metals from discarded electronics, and generates methane in open landfills. The Smart Waste Management System provides an end-to-end digital workflow to solve source segregation before collection ever arrives.
            </p>
            <p>
              Citizens upload photographs of household or campus waste items to receive immediate category identification, safe handling rules, and bin placement guidance. Once sorted, users submit scheduled collection requests with weight estimates and monitor dispatch status from pending review through completion.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-slate-200">
              <div>
                <p className="font-display font-semibold text-slate-900">Source Accuracy</p>
                <p className="text-sm text-slate-500 mt-1">
                  Visual inspection reduces cross-contamination in curbside recycling bins.
                </p>
              </div>
              <div>
                <p className="font-display font-semibold text-slate-900">Transparent Dispatch</p>
                <p className="text-sm text-slate-500 mt-1">
                  Every pickup request moves cleanly from Pending to Scheduled, In Progress, and Completed.
                </p>
              </div>
              <div>
                <p className="font-display font-semibold text-slate-900">Audit-Ready Reports</p>
                <p className="text-sm text-slate-500 mt-1">
                  Administrators track ward recovery rates and export CSV collection logs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Services */}
      <section id="services" className="bg-white border-y border-slate-200 py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              Our Services
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 mt-2">
              Integrated waste classification, collection logistics, and reporting
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-[#F8FAF9] border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
              <div className="space-y-3">
                <p className="font-mono text-xs text-emerald-700 font-semibold">01. Intelligent Sorting</p>
                <h3 className="font-display text-2xl font-bold text-slate-900">
                  Image-Based Waste Classification
                </h3>
                <p className="text-slate-600 leading-relaxed max-w-2xl">
                  Upload any photo of household waste to classify it across six municipal streams—Organic, Plastic, Paper, Metal, Glass, and Electronic waste—complete with preparation steps and material recovery guidance.
                </p>
              </div>
              <div className="mt-8 pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-slate-500">
                  Powered by Gemini Vision · Includes clearly labeled Rule-Based Demo mode
                </span>
                <button
                  type="button"
                  onClick={() => (user ? onNavigateWorkspace() : onOpenAuth('register'))}
                  className="px-4 py-2 text-sm font-medium text-emerald-800 bg-emerald-100/70 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Try Classifier
                </button>
              </div>
            </div>

            <div className="bg-[#F8FAF9] border border-slate-200 rounded-xl p-8 flex flex-col justify-between">
              <div className="space-y-3">
                <p className="font-mono text-xs text-emerald-700 font-semibold">02. Doorstep Pickup</p>
                <h3 className="font-display text-xl font-bold text-slate-900">
                  Scheduled Waste Collection
                </h3>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Book segregated pickups by choosing category, estimated weight in kilograms, pickup address, and preferred time window.
                </p>
              </div>
              <p className="text-xs text-slate-500 mt-6 pt-4 border-t border-slate-200">
                Real-time status tracking · Zero missed pickups
              </p>
            </div>

            <div className="bg-[#F8FAF9] border border-slate-200 rounded-xl p-8">
              <p className="font-mono text-xs text-emerald-700 font-semibold">03. Citizen Analytics</p>
              <h3 className="font-display text-xl font-bold text-slate-900 mt-3">
                Personal Recovery Dashboard
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed mt-3">
                Visualize submitted waste weight, category distributions via interactive Chart.js graphs, and full request history in one workspace.
              </p>
            </div>

            <div className="lg:col-span-2 bg-[#F8FAF9] border border-slate-200 rounded-xl p-8">
              <p className="font-mono text-xs text-emerald-700 font-semibold">04. Municipal Operations</p>
              <h3 className="font-display text-xl font-bold text-slate-900 mt-3">
                Admin Fleet Dispatch & Report Generation
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed mt-3 max-w-2xl">
                Authorized administrators review incoming citizen requests, assign collection crews, manage registered accounts, inspect system-wide Chart.js volume metrics, and export CSV reports for municipal audits.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Recycling Information */}
      <section id="recycling" className="max-w-7xl mx-auto px-6 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              Recycling Information
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 mt-2">
              Six-stream waste segregation standards
            </h2>
          </div>
          <p className="text-sm text-slate-500 max-w-md">
            Proper sorting at the source ensures maximum material recovery and prevents contamination across municipal processing bays.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {WASTE_CATEGORIES.map((category) => {
            const info = CATEGORY_INFO[category];
            const imgPath = FEATURED_CATEGORY_IMAGES[category];
            const showImage = imgPath && !failedCards[category];

            return (
              <article
                key={category}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                {imgPath && (
                  <div className="aspect-4/3 bg-slate-100 overflow-hidden">
                    {showImage ? (
                      <img
                        src={imgPath}
                        alt={`${category} sorting reference`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedCards((prev) => ({ ...prev, [category]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500 p-6">
                        <i className={`${info.iconClass} text-3xl mb-2`} aria-hidden="true" />
                        <span className="text-sm font-medium">{category}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{info.binColor}</span>
                      <i className={`${info.iconClass} text-slate-600`} aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-900 mt-2">
                      {category}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">{info.examples}</p>
                    <p className="text-sm text-slate-600 leading-relaxed mt-3">
                      {info.disposalSummary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Recovery Outcome: </span>
                    {info.recyclingOutcome}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Waste Management Awareness */}
      <section id="awareness" className="bg-slate-900 text-white py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold text-emerald-400 tracking-wide">
                Waste Management Awareness
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                Why source segregation directly protects ecosystems
              </h2>
              <p className="text-slate-300 leading-relaxed">
                When wet organic matter mixes with dry paper or plastic, up to 40% of otherwise recyclable material loses commercial viability and ends up buried or incinerated.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="p-6 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="font-mono tabular-nums text-2xl font-bold text-emerald-400">
                  95% Energy Saved
                </p>
                <h3 className="font-display font-semibold text-white mt-2">
                  Aluminum & Metal Recovery
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Recycling a single ton of aluminum scrap avoids over 8 tons of bauxite mining and reduces smelting energy demand by 95%.
                </p>
              </div>

              <div className="p-6 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="font-mono tabular-nums text-2xl font-bold text-emerald-400">
                  Zero Groundwater Leach
                </p>
                <h3 className="font-display font-semibold text-white mt-2">
                  Certified E-Waste Handling
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Keeping discarded batteries and circuit boards out of regular landfills prevents lead, cadmium, and mercury from entering soil water tables.
                </p>
              </div>

              <div className="p-6 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="font-mono tabular-nums text-2xl font-bold text-emerald-400">
                  17 Trees Preserved
                </p>
                <h3 className="font-display font-semibold text-white mt-2">
                  Clean Paper & Cardboard
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Every ton of dry sorted paper fibers recycled saves approximately 17 mature trees and 26,000 liters of industrial water.
                </p>
              </div>

              <div className="p-6 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="font-mono tabular-nums text-2xl font-bold text-emerald-400">
                  Methane Diversion
                </p>
                <h3 className="font-display font-semibold text-white mt-2">
                  Aerobic Composting
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  Diverting kitchen scraps to aerated composting or biodigesters replaces anaerobic landfill methane emissions with clean soil nutrients.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold text-emerald-700 tracking-wide">
              Contact Municipal Desk
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Questions about bulk pickups or ward schedules?
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Send an inquiry directly to the EcoSort administrative desk for residential society partnerships, e-waste drives, or service feedback.
            </p>
            <div className="pt-4 space-y-2 text-sm text-slate-600">
              <p>Support Desk · support@ecosort-waste.org</p>
              <p>Collection Hours · Monday – Saturday, 07:00 – 19:00</p>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8">
            <form onSubmit={handleContactSubmit} className="space-y-4">
              {contactError && (
                <div
                  role="alert"
                  className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg"
                >
                  {contactError}
                </div>
              )}
              {contactSent && (
                <div
                  role="status"
                  className="p-3 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg"
                >
                  Thank you. Your inquiry has been recorded and forwarded to our municipal administrators.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-sm font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Priya Nair"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-sm font-medium text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="priya@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-sm font-medium text-slate-700 mb-1">
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  placeholder="Campus e-waste collection drive"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-sm font-medium text-slate-700 mb-1">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Share pickup location details or service questions..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <button
                type="submit"
                disabled={contactLoading}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {contactLoading ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-2 font-display font-semibold text-slate-900">
            <i className="fa-solid fa-recycle text-emerald-700" aria-hidden="true" />
            <span>EcoSort · Smart Waste Management System</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#about" className="hover:text-slate-900">About</a>
            <a href="#services" className="hover:text-slate-900">Services</a>
            <a href="#recycling" className="hover:text-slate-900">Recycling</a>
            <a href="#contact" className="hover:text-slate-900">Contact</a>
          </div>
          <p className="text-xs text-slate-400">
            &copy; {new Date().getFullYear()} EcoSort Project
          </p>
        </div>
      </footer>
    </div>
  );
}
