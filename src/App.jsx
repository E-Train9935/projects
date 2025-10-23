import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CheckCircle,
  XCircle,
  BarChart2,
  MessageSquare,
  Upload,
  AlertTriangle,
  Cpu,
  Zap,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';

/* ----------------------------- CSV/JSON Parser ---------------------------- */
const parseCSV = (csvText) => {
  const lines = csvText.split('\n').filter((line) => line.trim() !== '');
  if (lines.length === 0) return [];

  const headers = lines[0]
    .split(',')
    .map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]/g, '_'));
  const data = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    if (values.length !== headers.length) continue;

    const row = {};
    headers.forEach((header, index) => {
      let value = values[index];
      if (header === 'price') {
        if (value && !isNaN(parseFloat(value))) {
          row[header] = parseFloat(value);
        } else {
          row[header] = value;
        }
      } else if (header === 'has_image' || header === 'is_available') {
        row[header] = String(value).toLowerCase() === 'true';
      } else if (header === 'option_complexity') {
        row[header] = parseInt(value, 10) || 1;
      } else {
        row[header] = value;
      }
    });

    if (row.id && row.name) data.push(row);
  }
  return data;
};

/* ------------------------------- Mocked Data ------------------------------ */
const MOCK_MENU_DATA = [
  { id: 'RMP001', name: 'Baked Strizzatta', price: 8.99, has_image: true, is_available: true, option_complexity: 4 },
  { id: 'RMP002', name: 'Mac & Cheese Bites', price: 7.99, has_image: true, is_available: true, option_complexity: 2 },
  { id: 'RMP003', name: 'Fresh Mozzarella Sticks', price: 8.99, has_image: false, is_available: true, option_complexity: 1 },
  { id: 'RMP004', name: 'Giant Soft Pretzel', price: 6.49, has_image: true, is_available: true, option_complexity: 3 },
  { id: 'RMP005', name: 'Basket of Onion Rings', price: 7.99, has_image: true, is_available: true, option_complexity: 1 },
  { id: 'RMP006', name: 'Basket of Sweet Potato Fries', price: 6.99, has_image: false, is_available: true, option_complexity: 3 },
  { id: 'RMP007', name: 'Hummus', price: 6.99, has_image: true, is_available: true, option_complexity: 4 },
  { id: 'RMP008', name: 'Loaded Nachos', price: 9.99, has_image: true, is_available: true, option_complexity: 4 },
  { id: 'RMP009', name: 'Chips & Queso', price: 7.49, has_image: true, is_available: true, option_complexity: 1 },
  { id: 'RMP010', name: 'Mini Corn Dogs', price: 7.99, has_image: true, is_available: false, option_complexity: 1 },
  { id: 'RMP011', name: 'Rockslide Sampler', price: 11.99, has_image: true, is_available: true, option_complexity: 1 },
  { id: 'RMP012', name: 'Build Your Own Basket', price: 5.99, has_image: true, is_available: true, option_complexity: 5 },
];

/* --------------------------------- Utils --------------------------------- */
const LOCAL_STORAGE_KEY = 'rmp_partner_feedback_v5';
const MOCK_USER_ID = 'DEMO-USER-2025';
const formatCurrency = (amount) => `$${Number(amount).toFixed(2)}`;

const toCSV = (rows) => {
  if (!rows || !rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.join(',')];
  for (const r of rows) lines.push(headers.map((h) => esc(r[h])).join(','));
  return lines.join('\n');
};

const download = (filename, text, mime = 'text/csv;charset=utf-8;') => {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

/* ---------------------------- Data Uploader UI ---------------------------- */
const DataUploader = ({ onDataLoad }) => {
  const [fileName, setFileName] = useState('No file selected');
  const [message, setMessage] = useState('');

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setFileName(file.name);
    setMessage('');

    const reader = new FileReader();
    reader.onload = (e) => {
      const fileContent = e.target.result;
      let data = [];

      try {
        if (file.type === 'application/json' || file.name.endsWith('.json')) {
          data = JSON.parse(fileContent);
          if (!Array.isArray(data)) {
            setMessage('Error: JSON file root must be an array of menu items.');
            return;
          }
        } else if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
          data = parseCSV(fileContent);
        } else {
          setMessage('Unsupported file type. Please use CSV or JSON.');
          return;
        }

        if (data.length > 0 && data.every((item) => item.id && item.name)) {
          onDataLoad(data);
          setMessage(`✅ Successfully loaded ${data.length} menu items from ${file.name}.`);
        } else {
          setMessage("⚠️ Data loaded but appears incomplete. Ensure all items have 'id' and 'name'.");
        }
      } catch (error) {
        setMessage(`❌ Error parsing file: ${error.message}`);
        console.error('File parsing error:', error);
      }
    };

    reader.onerror = () => {
      setMessage('Error reading file.');
    };

    reader.readAsText(file);
  };

  return (
    <div className="p-4 bg-gray-100 rounded-lg border border-gray-300">
      <h3 className="text-lg font-semibold text-gray-800 flex items-center mb-2">
        <Upload className="w-5 h-5 mr-2 text-indigo-500" /> Upload Menu Data
      </h3>
      <p className="text-sm text-gray-600 mb-3">
        Upload your CSV or JSON file to analyze a new menu feed. Items: <code>id</code>, <code>name</code>, <code>price</code>,{' '}
        <code>has_image</code>, <code>is_available</code>, <code>option_complexity</code>.
      </p>
      <label className="block">
        <span className="sr-only">Choose menu file</span>
        <input
          type="file"
          accept=".csv,.json"
          onChange={handleFileChange}
          className="block w-full text-sm text-gray-500
            file:mr-4 file:py-2 file:px-4
            file:rounded-full file:border-0
            file:text-sm file:font-semibold
            file:bg-indigo-50 file:text-indigo-700
            hover:file:bg-indigo-100 cursor-pointer"
        />
      </label>
      <p className="mt-2 text-xs text-gray-500">{message || `Current Status: ${fileName}`}</p>
    </div>
  );
};

/* ---------------------------------- App ---------------------------------- */
const App = () => {
  const [activeTab, setActiveTab] = useState('Validation');
  const [menuData, setMenuData] = useState(MOCK_MENU_DATA);

  const [rules, setRules] = useState({
    maxOptionComplexity: 4,
    minPrice: 4.99,
  });

  const [validationResults, setValidationResults] = useState([]);
  const [optimizationSuggestions, setOptimizationSuggestions] = useState([]);

  // localStorage-powered feedback
  const [feedbackItems, setFeedbackItems] = useState(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      return stored
        ? JSON.parse(stored).map((item) => ({
            ...item,
            timestamp: new Date(item.timestamp),
          }))
        : [];
    } catch (e) {
      console.error('Could not load state from localStorage', e);
      return [];
    }
  });

  const isAuthReady = true;
  const userId = MOCK_USER_ID;

  const handleDataLoad = useCallback((data) => {
    setMenuData(data);
    setActiveTab('Validation');
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(feedbackItems));
    } catch (e) {
      console.error('Could not save state to localStorage', e);
    }
  }, [feedbackItems]);

  /* --------------------------- Validation --------------------------- */
  const runValidation = useCallback(
    (data, r) => {
      const results = [];
      data.forEach((item) => {
        // price required & correct format
        if (
          typeof item.price !== 'number' ||
          item.price <= 0 ||
          (typeof item.price === 'number' && item.price.toFixed(2) !== String(item.price))
        ) {
          if (typeof item.price === 'string') {
            results.push({
              id: item.id,
              name: item.name,
              status: 'ERROR',
              message: `Price is type String: "${item.price}". Must be a Number (e.g., 12.49) for feed integration.`,
            });
          } else {
            results.push({
              id: item.id,
              name: item.name,
              status: 'ERROR',
              message: 'Price is missing, zero, or incorrectly formatted.',
            });
          }
        }

        if (typeof item.is_available !== 'boolean') {
          results.push({
            id: item.id,
            name: item.name,
            status: 'ERROR',
            message: 'Availability status (is_available) is not a boolean.',
          });
        }

        if (typeof item.name === 'string' && item.name.length < 5) {
          results.push({
            id: item.id,
            name: item.name,
            status: 'WARNING',
            message: 'Name is too short. Consider a more descriptive title for better SEO/conversion.',
          });
        }

        // partner-configurable checks
        if (typeof item.price === 'number' && item.price < r.minPrice) {
          results.push({
            id: item.id,
            name: item.name,
            status: 'WARNING',
            message: `Price below minimum (${formatCurrency(r.minPrice)}).`,
          });
        }
        if ((item.option_complexity || 0) > r.maxOptionComplexity) {
          results.push({
            id: item.id,
            name: item.name,
            status: 'WARNING',
            message: `Option complexity (${item.option_complexity}) exceeds max (${r.maxOptionComplexity}).`,
          });
        }
      });
      return results;
    },
    []
  );

  /* ---------------------- Optimization / Consultancy (P3) ---------------------- */
  const generateOptimizations = useCallback((data, currentValidationResults, r) => {
    const suggestions = [];
    data.forEach((item) => {
      const hasCriticalError = currentValidationResults.some((e) => e.id === item.id && e.status === 'ERROR');
      if (hasCriticalError) return;

      if (!item.has_image && (item.option_complexity || 0) <= 2) {
        suggestions.push({
          id: item.id,
          name: item.name,
          type: 'Visibility',
          suggestion: 'Critical: Item lacks an image. Add high-quality media for a 30%+ visibility boost.',
        });
      }
      if ((item.option_complexity || 0) > r.maxOptionComplexity) {
        suggestions.push({
          id: item.id,
          name: item.name,
          type: 'Structure',
          suggestion: `High Conversion Risk: Too many modifications (>${r.maxOptionComplexity}). Simplify to reduce abandonment.`,
        });
      }
      if (typeof item.price === 'number' && item.price < Math.max(10.0, r.minPrice) && (item.option_complexity || 0) >= 3) {
        suggestions.push({
          id: item.id,
          name: item.name,
          type: 'Business Model',
          suggestion: `Low Margin Alert: Price (${formatCurrency(item.price)}) is low for high complexity. Raise price or simplify prep.`,
        });
      }
    });
    return suggestions;
  }, []);

  // recompute when data or rules change
  useEffect(() => {
    const calculatedValidationResults = runValidation(menuData, rules);
    setValidationResults(calculatedValidationResults);

    const calculatedOptimizationSuggestions = generateOptimizations(menuData, calculatedValidationResults, rules);
    setOptimizationSuggestions(calculatedOptimizationSuggestions);
  }, [menuData, rules, runValidation, generateOptimizations]);

  /* ----------------------- Feedback / Prioritization (P2) ---------------------- */
  const addFeedback = useCallback(
    (newFeedback) => {
      const newItem = {
        ...newFeedback,
        impact: Number(newFeedback.impact),
        difficulty: Number(newFeedback.difficulty),
        timestamp: new Date().toISOString(),
        authorId: userId,
        id: crypto.randomUUID(),
      };
      setFeedbackItems((prev) => [...prev, newItem]);
    },
    [userId]
  );

  const prioritizedFeedback = useMemo(() => {
    return feedbackItems
      .map((item) => ({
        ...item,
        priorityScore: (item.impact || 0) * (6 - (item.difficulty || 0)),
      }))
      .sort((a, b) => b.priorityScore - a.priorityScore);
  }, [feedbackItems]);

  /* ----------------------------------- KPIs ----------------------------------- */
  const kpis = useMemo(() => {
    const total = menuData.length || 1;
    const criticalErrors = validationResults.filter((r) => r.status === 'ERROR');
    const errorIds = new Set(criticalErrors.map((e) => e.id));
    const validItems = menuData.filter((i) => !errorIds.has(i.id));

    const imageCoverage = Math.round((menuData.filter((i) => i.has_image).length / total) * 100);
    const availabilityRate = Math.round((menuData.filter((i) => i.is_available === true).length / total) * 100);
    const highComplexityRate = Math.round((menuData.filter((i) => (i.option_complexity || 0) > 4).length / total) * 100);
    const passRate = Math.round((validItems.length / total) * 100);
    const criticalErrorRate = 100 - passRate;

    return { passRate, criticalErrorRate, imageCoverage, availabilityRate, highComplexityRate };
  }, [menuData, validationResults]);

  const complexityBuckets = useMemo(() => {
    const counts = {};
    menuData.forEach((i) => {
      const c = Number(i.option_complexity || 0);
      counts[c] = (counts[c] || 0) + 1;
    });
    return Object.keys(counts)
      .sort((a, b) => a - b)
      .map((k) => ({ complexity: k, items: counts[k] }));
  }, [menuData]);

  /* ------------------------------- Subcomponents ------------------------------ */
  const KPICard = ({ label, value, suffix = '%', good }) => (
    <div className="p-4 bg-white rounded-xl shadow border border-gray-100">
      <div className="text-sm text-gray-500">{label}</div>
      <div className={`mt-1 text-2xl font-extrabold ${good ? 'text-emerald-600' : 'text-rose-600'}`}>
        {value}
        {suffix}
      </div>
    </div>
  );

  const ComplexityChart = () => (
    <div className="p-4 bg-white rounded-xl shadow border border-gray-100">
      <div className="mb-3 font-semibold text-gray-700">Option Complexity Distribution</div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={complexityBuckets}>
            <XAxis dataKey="complexity" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="items" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );

  const FeedbackForm = () => {
    const [formData, setFormData] = useState({ summary: '', impact: 3, difficulty: 3 });

    const handleChange = (e) => {
      const { name, value } = e.target;
      setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (e) => {
      e.preventDefault();
      if (formData.summary.trim()) {
        addFeedback(formData);
        setFormData({ summary: '', impact: 3, difficulty: 3 });
      }
    };

    return (
      <form onSubmit={handleSubmit} className="p-6 bg-white rounded-xl shadow-inner border border-gray-100">
        <h3 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
          <MessageSquare className="w-5 h-5 mr-2 text-indigo-500" /> Log Partner Feedback / Feature Request
        </h3>
        <textarea
          name="summary"
          value={formData.summary}
          onChange={handleChange}
          rows="3"
          placeholder="Describe the partner issue or proposed feature..."
          required
          className="w-full p-3 mb-4 border border-gray-300 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 transition duration-150"
        />
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700">Business Impact (1=Low, 5=High)</label>
            <input
              type="number"
              name="impact"
              value={formData.impact}
              onChange={handleChange}
              min="1"
              max="5"
              required
              className="mt-1 w-full p-2 border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Technical Difficulty (1=Easy, 5=Hard)</label>
            <input
              type="number"
              name="difficulty"
              value={formData.difficulty}
              onChange={handleChange}
              min="1"
              max="5"
              required
              className="mt-1 w-full p-2 border border-gray-300 rounded-lg"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={!isAuthReady}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded-lg transition duration-200 disabled:opacity-50"
        >
          Submit Feedback
        </button>
      </form>
    );
  };

  /* -------------------------- Dual-audience summaries -------------------------- */
  const topItem = prioritizedFeedback[0];
  const technicalSummary = topItem
    ? `Root cause & fix: ${topItem.summary}. Proposed change requires ${
        topItem.difficulty <= 2 ? 'minor' : 'moderate'
      } engineering effort.`
    : '';
  const businessSummary = topItem
    ? `Why now: High partner impact (${topItem.impact}/5). Estimated lift via improved conversion/retention. Prioritized score ${topItem.priorityScore.toFixed(
        1
      )}.`
    : '';

  /* ---------------------------------- Render --------------------------------- */
  return (
    <div className="min-h-screen bg-gray-50 font-sans p-4 sm:p-8">
      <header className="mb-6 bg-white p-6 rounded-2xl shadow-xl">
        <h1 className="text-3xl font-extrabold text-indigo-700 flex items-center">
          <span className="text-3xl mr-3">🍕</span>
          Rocky Mountain Pizza Partner Performance & Advocacy Hub
        </h1>
        <p className="mt-1 text-gray-600">
          Analyzing <strong>{menuData.length}</strong> Menu items.{' '}
          <span className="text-gray-500 font-medium">(Made by: Ethian Chiu)</span>
        </p>

        {/* Data Uploader */}
        <div className="mt-4">
          <DataUploader onDataLoad={handleDataLoad} />
        </div>
      </header>

      {/* Partner-configurable rules */}
      <div className="mb-6 p-4 bg-white rounded-xl shadow border border-gray-100">
        <div className="text-lg font-semibold text-gray-700 mb-2 ">Validation Rules</div>
        <p className="mt-1 text-gray-600">
          <span className="text-gray-600 font-small">This section lets you customize the quality standards used during menu data checks. Adjust parameters like maximum option complexity or minimum price thresholds to simulate different partner configurations. These rules define how strictly the system flags potential data issues before feed submission.</span>
        </p>
        <div className="flex flex-wrap gap-6 items-center mt-4">
          <label className="text-sm text-gray-600">
            Max Option Complexity:&nbsp;
            <input
              type="number"
              className="border rounded px-2 py-1 w-20"
              value={rules.maxOptionComplexity}
              onChange={(e) => setRules((r) => ({ ...r, maxOptionComplexity: Number(e.target.value) }))}
            />
          </label>
          <label className="text-sm text-gray-600">
            Min Price:&nbsp;
            <input
              type="number"
              step="0.01"
              className="border rounded px-2 py-1 w-24"
              value={rules.minPrice}
              onChange={(e) => setRules((r) => ({ ...r, minPrice: Number(e.target.value) }))}
            />
          </label>

          
        </div>
      </div>

      {/* Exec KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <KPICard label="Validation Pass Rate" value={kpis.passRate} good />
        <KPICard label="Critical Error Rate" value={kpis.criticalErrorRate} />
        <KPICard label="Image Coverage" value={kpis.imageCoverage} good />
        <KPICard label="Availability Rate" value={kpis.availabilityRate} good />
        <KPICard label="% High Complexity" value={kpis.highComplexityRate} />
      </div>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200">
        <div className="flex flex-wrap -mb-px text-sm font-medium text-center">
          {[
            { name: 'Validation', icon: CheckCircle, count: validationResults.filter((r) => r.status !== 'OK').length },
            { name: 'Optimization', icon: Zap, count: optimizationSuggestions.length },
            { name: 'Partner Feedback', icon: MessageSquare, count: prioritizedFeedback.length },
          ].map((tab) => (
            <button
              key={tab.name}
              onClick={() => setActiveTab(tab.name)}
              className={`p-4 border-b-2 transition-colors duration-200 flex items-center ${
                activeTab === tab.name
                  ? 'border-indigo-600 text-indigo-600 font-semibold bg-indigo-50'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <tab.icon className="w-5 h-5 mr-2" />
              {tab.name}
              {tab.count > 0 && (
                <span
                  className={`ml-2 px-2 py-0.5 text-xs font-bold rounded-full ${
                    tab.name === 'Validation' ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="bg-white p-6 rounded-xl shadow-xl">
        {activeTab === 'Validation' && (
  <section className="space-y-6">
    {/* Title + export */}
    <div className="flex items-center justify-between">
      <h2 className="text-2xl font-bold text-gray-800">
        Menu Data Integrity Validation ({validationResults.filter(r => r.status === 'ERROR').length} Errors)
      </h2>
      <button
        onClick={() =>
          download(
            'validation_report.json',
            JSON.stringify(validationResults, null, 2),
            'application/json'
          )
        }
        className="px-3 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm font-semibold hover:bg-gray-200 border"
      >
        Export JSON
      </button>
    </div>

    <p className="text-gray-500">
      Technical check of the Rocky Mountain Pizza menu feed against critical integration requirements.
    </p>

    {/* Header (desktop/tablet) */}
    <div className="hidden md:grid grid-cols-12 font-semibold py-2 border-b border-gray-200">
      <div className="col-span-3 text-left">Item (ID)</div>
      <div className="col-span-3 text-center">Type</div>
      <div className="col-span-6 text-right pr-16">Message</div>
    </div>

    {/* Header (mobile) */}
    <div className="grid md:hidden grid-cols-2 font-semibold py-2 border-b border-gray-200">
      <div>Item</div>
      <div className="text-right">Type / Message</div>
    </div>

    {/* Rows */}
    {Array.isArray(validationResults) && validationResults.length > 0 ? (
      <div className="divide-y divide-gray-100">
        {validationResults.map((result, index) => (
          <div
            key={`${result.id || 'row'}-${index}`}
            className="grid grid-cols-12 items-center gap-y-2 py-4 hover:bg-gray-50 transition duration-100"
          >
            {/* Item (ID) */}
            <div className="col-span-12 md:col-span-3 text-left">
              <div className="font-medium text-gray-800">{result.name}</div>
              <div className="text-xs text-gray-400">ID: {result.id}</div>
            </div>

            {/* Type */}
            <div className="col-span-6 md:col-span-3 flex items-center md:justify-center text-sm">
              {result.status === 'ERROR' ? (
                <XCircle className="w-5 h-5 text-red-500 mr-2" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-yellow-500 mr-2" />
              )}
              <span
                className={`font-bold ${
                  result.status === 'ERROR' ? 'text-red-500' : 'text-yellow-500'
                }`}
              >
                {result.status}
              </span>
            </div>

            {/* Message */}
            <div className="col-span-6 md:col-span-6 md:text-right text-sm text-gray-600">
              {result.message}
            </div>
          </div>
        ))}
      </div>
    ) : (
      <div className="p-8 text-center bg-green-50 rounded-lg text-green-700">
        <CheckCircle className="w-8 h-8 mx-auto mb-3" />
        <p className="text-lg font-medium">
          Validation Passed! No critical data errors found in the current feed.
        </p>
      </div>
    )}
  </section>
)}

        {activeTab === 'Optimization' && (
          <div className="space-y-6">
            <ComplexityChart />
            <h2 className="text-2xl font-bold text-gray-800">
              Product Optimization & Consultancy ({optimizationSuggestions.length} Suggestions)
            </h2>
            <p className="text-gray-500">
              Business-focused recommendations to maximize sales and conversion based on product best practices. (Items with
              Validation Errors are skipped).
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-semibold text-center py-2 border-b border-gray-200">
              <span className="col-span-1 md:col-span-2 text-left">Item (ID)</span>
              <span>Type</span>
              <span>Recommendation</span>
            </div>

            {optimizationSuggestions.length > 0 ? (
              <div className="divide-y divide-gray-100">
                {optimizationSuggestions.map((item, index) => (
                  <div key={`${item.id}-${index}`} className="grid grid-cols-1 md:grid-cols-3 gap-4 py-4 hover:bg-gray-50 transition duration-100">
                    <div className="col-span-1 md:col-span-2 font-medium text-gray-700 text-sm">
                      <span className="block text-base">{item.name}</span>
                      <span className="text-xs text-gray-400">ID: {item.id}</span>
                    </div>
                    <div className="flex items-center text-sm">
                      <Zap className="w-5 h-5 text-blue-500 mr-2" />
                      <span className="font-bold text-blue-600">{item.type}</span>
                    </div>
                    <div className="text-sm text-gray-600">{item.suggestion}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center bg-blue-50 rounded-lg text-blue-700">
                <BarChart2 className="w-8 h-8 mx-auto mb-3" />
                <p className="text-lg font-medium">No immediate optimization opportunities found. Menu is highly optimized!</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'Partner Feedback' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1">
              <FeedbackForm />
              <div className="mt-4 p-4 bg-yellow-50 border-l-4 border-yellow-400 text-yellow-800 rounded-lg text-sm">
                <p>
                  ⚠️<strong>Notice:</strong> Feedback is saved locally using <code>localStorage</code>. It will
                  persist for your browser, but it cannot be shared with others.
                </p>
              </div>
            </div>

            <div className="lg:col-span-2">
              <h2 className="text-2xl font-bold text-gray-800 mb-4">Prioritized Feature Advocacy Dashboard</h2>
              <p className="text-gray-500 mb-6">
                Requests are prioritized based on <strong>Impact × (6 − Difficulty)</strong>. This list guides cross-functional
                engagement with Product/Engineering.
              </p>

              <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                {prioritizedFeedback.length > 0 ? (
                  prioritizedFeedback.map((item) => (
                    <div key={item.id} className="p-4 bg-white hover:bg-gray-50 transition duration-100">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center">
                          <span className="text-2xl font-extrabold mr-3 text-indigo-600">
                            {item.priorityScore.toFixed(0)}
                          </span>
                          <p className="font-semibold text-gray-900">{item.summary}</p>
                        </div>
                        <span
                          className={`text-xs font-bold px-3 py-1 rounded-full ${
                            item.priorityScore > 15
                              ? 'bg-red-100 text-red-600'
                              : item.priorityScore > 8
                              ? 'bg-yellow-100 text-yellow-600'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          Score: {item.priorityScore.toFixed(1)}
                        </span>
                      </div>
                      <div className="flex text-xs text-gray-500 space-x-4 ml-8">
                        <span>
                          Impact: <span className="font-medium text-gray-700">{item.impact}/5</span>
                        </span>
                        <span>
                          Difficulty: <span className="font-medium text-gray-700">{item.difficulty}/5</span>
                        </span>
                        <span className="hidden sm:inline">Author: {item.authorId}</span>
                        <span>{new Date(item.timestamp).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-gray-500">
                    No feedback items logged yet. Use the form to start advocating for new features!
                  </div>
                )}
              </div>

              {/* Dual-audience summaries */}
              {topItem && (
                <div className="mt-6 grid md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 border">
                    <div className="font-semibold text-slate-700 mb-2">Technical Summary</div>
                    <p className="text-sm text-slate-700">{technicalSummary}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-amber-50 border">
                    <div className="font-semibold text-amber-700 mb-2">Business Case Summary</div>
                    <p className="text-sm text-amber-800">{businessSummary}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Exports */}
      <div className="mt-6 flex justify-end gap-4">
            <button
              onClick={() => download('validation_report.csv', toCSV(validationResults))}
              className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
            >
              Export Validation CSV
            </button>
            <button
              onClick={() => download('optimization_suggestions.csv', toCSV(optimizationSuggestions))}
              className="px-3 py-2 rounded-lg bg-slate-700 text-white text-sm font-semibold hover:bg-slate-800"
            >
              Export Suggestions CSV
            </button>
          </div>
    </div>
  );
};

export default App;
