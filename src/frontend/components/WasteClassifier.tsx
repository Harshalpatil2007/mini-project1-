import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { apiRequest, ApiError } from '../api/client';
import {
  CATEGORY_INFO,
  WASTE_CATEGORIES,
  type WasteCategory,
  type WasteClassification,
} from '../types';

interface WasteClassifierProps {
  onScheduleCollection: (prefill: {
    category: WasteCategory;
    weightKg: number;
    classificationId: number;
  }) => void;
  onClassificationSaved: () => void;
}

const SAMPLE_PHOTOS: Array<{ label: string; categoryHint: WasteCategory; src: string }> = [
  {
    label: 'Organic Kitchen Scraps',
    categoryHint: 'Organic Waste',
    src: '/src/assets/images/waste_organic_compost_1795773156376.jpg',
  },
  {
    label: 'PET Plastic Bottles',
    categoryHint: 'Plastic Waste',
    src: '/src/assets/images/waste_plastic_bottles_1795773156243.jpg',
  },
  {
    label: 'Electronic Circuit Boards',
    categoryHint: 'Electronic Waste',
    src: '/src/assets/images/waste_ewaste_electronics_1795773155937.jpg',
  },
];

export function WasteClassifier({
  onScheduleCollection,
  onClassificationSaved,
}: WasteClassifierProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [fileNameHint, setFileNameHint] = useState<string>('');
  const [estimatedWeight, setEstimatedWeight] = useState<string>('1.5');
  const [classifierMode, setClassifierMode] = useState<'ai' | 'demo'>('ai');
  const [demoCategory, setDemoCategory] = useState<WasteCategory>('Plastic Waste');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<WasteClassification | null>(null);
  const [history, setHistory] = useState<WasteClassification[]>([]);

  async function loadHistory() {
    try {
      const data = await apiRequest<{ classifications: WasteClassification[] }>('/api/waste/history');
      setHistory(data.classifications);
    } catch {
      // Handled gracefully
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  function processFile(file: File) {
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Unsupported file type. Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be smaller than 4 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedImage(reader.result);
        setFileNameHint(file.name);
        setResult(null);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }

  function selectSamplePhoto(sample: (typeof SAMPLE_PHOTOS)[number]) {
    setError('');
    setSelectedImage(sample.src);
    setFileNameHint(sample.label);
    setDemoCategory(sample.categoryHint);
    setResult(null);
  }

  async function runClassification() {
    if (!selectedImage) {
      setError('Please upload a waste photo or choose a sample image first.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<{ classification: WasteClassification }>('/api/waste/classify', {
        method: 'POST',
        body: JSON.stringify({
          imageData: selectedImage,
          fileName: fileNameHint,
          estimatedWeightKg: Number(estimatedWeight) || 1.5,
          mode: classifierMode,
          demoCategory: classifierMode === 'demo' ? demoCategory : undefined,
        }),
      });
      setResult(data.classification);
      await loadHistory();
      onClassificationSaved();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Classification failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Waste Classification Module
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Upload a waste image to classify into Organic, Plastic, Paper, Metal, Glass, or Electronic waste.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => {
              setClassifierMode('ai');
              setError('');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              classifierMode === 'ai'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Gemini Vision AI
          </button>
          <button
            type="button"
            onClick={() => {
              setClassifierMode('demo');
              setError('');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              classifierMode === 'demo'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rule-Based Demo (Simulated)
          </button>
        </div>
      </div>

      {classifierMode === 'demo' && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="font-semibold">Rule-Based Demo Classifier (Simulated): </span>
            Select a target category below or test with sample photos when running without an AI Vision model key.
          </div>
          <select
            aria-label="Select simulated waste category"
            value={demoCategory}
            onChange={(e) => setDemoCategory(e.target.value as WasteCategory)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-amber-300 rounded-lg text-slate-900 shrink-0"
          >
            {WASTE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Upload & Input Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className="border-2 border-dashed border-slate-300 hover:border-emerald-700 rounded-xl p-6 text-center cursor-pointer transition-colors bg-[#F8FAF9]"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            {selectedImage ? (
              <div className="space-y-3">
                <img
                  src={selectedImage}
                  alt="Selected waste preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-56 object-cover rounded-lg border border-slate-200"
                />
                <p className="text-xs text-slate-500 truncate">
                  {fileNameHint || 'Uploaded image'} · Click to replace
                </p>
              </div>
            ) : (
              <div className="py-8 space-y-2">
                <i className="fa-solid fa-cloud-arrow-up text-3xl text-emerald-700" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-800">
                  Drop waste photo here or click to browse
                </p>
                <p className="text-xs text-slate-500">
                  Supports JPEG, PNG, WebP up to 4 MB
                </p>
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">
              Or test with a sample waste image
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SAMPLE_PHOTOS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => selectSamplePhoto(sample)}
                  className={`p-2 text-left border rounded-lg transition-colors cursor-pointer ${
                    selectedImage === sample.src
                      ? 'border-emerald-700 bg-emerald-50/50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <img
                    src={sample.src}
                    alt={sample.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-14 object-cover rounded-md mb-1.5"
                  />
                  <span className="block text-xs font-medium text-slate-700 truncate">
                    {sample.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="est-weight" className="block text-sm font-medium text-slate-700 mb-1">
              Estimated Weight (kg)
            </label>
            <input
              id="est-weight"
              type="number"
              step="0.1"
              min="0.1"
              max="5000"
              value={estimatedWeight}
              onChange={(e) => setEstimatedWeight(e.target.value)}
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg space-y-2"
            >
              <p>{error}</p>
              {classifierMode === 'ai' && (
                <button
                  type="button"
                  onClick={() => {
                    setClassifierMode('demo');
                    setError('');
                  }}
                  className="text-xs font-semibold underline cursor-pointer"
                >
                  Switch to Rule-Based Demo Classifier (Simulated)
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={loading || !selectedImage}
            onClick={runClassification}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading
              ? 'Analyzing Waste Image...'
              : classifierMode === 'demo'
              ? 'Run Simulated Classification'
              : 'Classify Waste with AI'}
          </button>
        </div>

        {/* Classification Output Panel */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          {result ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">
                    {result.classifier_mode === 'rule-based-demo'
                      ? 'Rule-Based Demo Classifier (Simulated)'
                      : 'Gemini Vision AI'}
                    <span className="mx-1.5">·</span>
                    <span className="font-mono tabular-nums">{result.confidence}% confidence</span>
                  </p>
                  <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">
                    {result.category}
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Identified Item: <span className="font-medium text-slate-900">{result.item_name}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onScheduleCollection({
                      category: result.category,
                      weightKg: result.estimated_weight_kg,
                      classificationId: result.id,
                    })
                  }
                  className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Schedule Collection
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <div className="md:col-span-5">
                  <p className="text-xs font-medium text-slate-500 mb-2">Uploaded Image</p>
                  <img
                    src={result.image_data}
                    alt={result.item_name}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-4/3 object-cover rounded-lg border border-slate-200"
                  />
                  <p className="text-xs text-slate-500 mt-2">
                    Bin Stream: <span className="font-medium text-slate-800">{CATEGORY_INFO[result.category].binColor}</span>
                  </p>
                </div>

                <div className="md:col-span-7 space-y-4">
                  <div className="p-4 bg-[#F8FAF9] border border-slate-200 rounded-lg">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <i className="fa-solid fa-trash-can-arrow-up text-emerald-700" aria-hidden="true" />
                      <span>Disposal Instructions</span>
                    </h3>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                      {result.disposal_instructions}
                    </p>
                  </div>

                  <div className="p-4 bg-[#F8FAF9] border border-slate-200 rounded-lg">
                    <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <i className="fa-solid fa-recycle text-emerald-700" aria-hidden="true" />
                      <span>Recycling Suggestions</span>
                    </h3>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                      {result.recycling_suggestions}
                    </p>
                  </div>

                  {result.reasoning && (
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Analysis Note: {result.reasoning}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center max-w-md mx-auto space-y-3">
              <i className="fa-solid fa-camera text-3xl text-slate-300" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Classification Results Appear Here
              </h2>
              <p className="text-sm text-slate-500">
                Upload a waste photo on the left or pick one of the three sample images to inspect predicted category, safe disposal steps, and recycling options.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Classification History */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Recent Waste Scans
          </h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {history.length} saved
          </span>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No waste images classified yet. Run your first classification above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Item</th>
                  <th className="py-2.5 px-4">Predicted Category</th>
                  <th className="py-2.5 px-4">Classifier</th>
                  <th className="py-2.5 px-4 text-right">Weight (kg)</th>
                  <th className="py-2.5 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {history.slice(0, 8).map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={item.image_data}
                          alt={item.item_name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-md object-cover border border-slate-200 shrink-0"
                        />
                        <span className="font-medium text-slate-900">{item.item_name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{item.category}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {item.classifier_mode === 'rule-based-demo'
                        ? 'Simulated Demo'
                        : 'Gemini Vision AI'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {item.estimated_weight_kg.toFixed(1)}
                    </td>
                    <td className="py-3 pl-4 text-right">
                      <button
                        type="button"
                        onClick={() => setResult(item)}
                        className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        View Guide
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
