import { useEffect, useState } from 'react';
import { ArrowRightLeft, CarFront, MessageSquare, Send } from 'lucide-react';
import { formatBdt } from '../data/vehicles.ts';
import type { ComparisonVerdict, Language, Vehicle } from '../types/showroom.ts';

interface AiShowroomPanelProps {
  vehicles: Vehicle[];
  selectedVehicle: Vehicle;
  onSelectVehicle: (vehicle: Vehicle) => void;
  lang: Language;
}

const SUGGESTED_QUESTIONS_EN = [
  'Which SUV has the highest discount in BDT?',
  'Compare Changan UNI-K vs FAW Bestune T99 for a family.',
  'What is the best FAW or Changan car under ৳ 45 Lakh?',
];

const SUGGESTED_QUESTIONS_BN = [
  'সবচেয়ে বেশি ডিসকাউন্ট কোন গাড়িতে আছে?',
  'পরিবারের জন্য Changan UNI-K নাকি FAW Bestune T99 ভালো হবে?',
  '৪৫ লাখ টাকার মধ্যে সেরা গাড়ি কোনটি?',
];

function serializeCatalogForAi(vehicles: Vehicle[]) {
  return vehicles.map((v) => ({
    id: v.id,
    brand: v.brand,
    model: v.model,
    trim: v.trim,
    bodyStyle: v.bodyStyle,
    mrpBdt: v.mrpBdt,
    discountPercent: v.discountPercent,
    offerPriceBdt: v.offerPriceBdt,
    specs: v.specs,
  }));
}

export default function AiShowroomPanel({
  vehicles,
  selectedVehicle,
  onSelectVehicle,
  lang,
}: AiShowroomPanelProps) {
  const [question, setQuestion] = useState('');
  const [advisorAnswer, setAdvisorAnswer] = useState<string | null>(null);
  const [advisorError, setAdvisorError] = useState<string | null>(null);
  const [advisorLoading, setAdvisorLoading] = useState(false);

  const [compareFirstId, setCompareFirstId] = useState<string>(vehicles[0]?.id ?? '');
  const [compareSecondId, setCompareSecondId] = useState<string>(
    vehicles[1]?.id ?? vehicles[0]?.id ?? '',
  );
  const [verdict, setVerdict] = useState<ComparisonVerdict | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);

  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (vehicles.length === 0) return;
    if (!vehicles.some((v) => v.id === compareFirstId)) {
      setCompareFirstId(vehicles[0].id);
    }
    if (!vehicles.some((v) => v.id === compareSecondId) || compareFirstId === compareSecondId) {
      const alt = vehicles.find((v) => v.id !== compareFirstId) ?? vehicles[0];
      setCompareSecondId(alt.id);
    }
  }, [vehicles, compareFirstId, compareSecondId]);

  const askAdvisor = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setAdvisorLoading(true);
    setAdvisorError(null);

    try {
      const response = await fetch('/api/showroom/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          vehicleId: selectedVehicle.id,
          language: lang,
          vehicles: serializeCatalogForAi(vehicles),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to get response from advisor.');
      }
      setAdvisorAnswer(data.answer);
    } catch (err) {
      setAdvisorError(err instanceof Error ? err.message : 'Unable to reach advisor.');
    } finally {
      setAdvisorLoading(false);
    }
  };

  const runComparison = async () => {
    if (compareFirstId === compareSecondId) {
      setCompareError(
        lang === 'bn'
          ? 'তুলনা করার জন্য দুটি আলাদা গাড়ি নির্বাচন করুন।'
          : 'Please choose two different models to compare.',
      );
      return;
    }
    setCompareLoading(true);
    setCompareError(null);

    try {
      const response = await fetch('/api/showroom/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstId: compareFirstId,
          secondId: compareSecondId,
          language: lang,
          vehicles: serializeCatalogForAi(vehicles),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to compare models.');
      }
      setVerdict(data.verdict);
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : 'Unable to run comparison.');
    } finally {
      setCompareLoading(false);
    }
  };

  const suggestions = lang === 'bn' ? SUGGESTED_QUESTIONS_BN : SUGGESTED_QUESTIONS_EN;

  return (
    <div className="space-y-12">
      {/* Studio Gallery Strip */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-[#0B5D4B] mb-1">
              {lang === 'bn' ? 'স্টুডিও গ্যালারি · FAW ও Changan' : 'Studio Gallery · FAW & Changan'}
            </p>
            <h3 className="text-2xl font-semibold text-[#111418]">
              {lang === 'bn'
                ? 'যেকোনো মডেল নির্বাচন করে ৩৬০° ভিউ ও অফার দেখুন'
                : 'Select any showcase photo to load in 360° Studio'}
            </h3>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {vehicles.map((item) => {
            const isActive = item.id === selectedVehicle.id;
            const imgFailed = failedImages[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectVehicle(item)}
                className={`group text-left rounded-xl overflow-hidden bg-white border transition-all ${
                  isActive
                    ? 'border-[#0B5D4B] ring-1 ring-[#0B5D4B]'
                    : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300'
                }`}
              >
                <div className="aspect-[4/3] w-full bg-slate-900 overflow-hidden relative">
                  {imgFailed ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 text-slate-300 p-4">
                      <CarFront className="w-10 h-10 mb-2 text-slate-400" />
                      <span className="text-sm font-medium">{item.brand} {item.model}</span>
                    </div>
                  ) : (
                    <img
                      src={item.image}
                      alt={`${item.brand} ${item.model}`}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, [item.id]: true }))}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {item.brand} · {item.bodyStyle}
                    </p>
                    <p className="text-base font-semibold text-[#111418]">{item.model}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-mono tabular-nums font-semibold text-[#0B5D4B]">
                      {formatBdt(item.offerPriceBdt)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.discountPercent}% {lang === 'bn' ? 'ছাড়' : 'off'}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* AI Concierge & AI Model Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* AI Showroom Advisor */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#0B5D4B] mb-1">
                {lang === 'bn' ? 'এআই শোরুম গাইড' : 'AI Showroom Advisor'}
              </p>
              <h3 className="text-xl font-semibold text-[#111418]">
                {lang === 'bn'
                  ? 'বাজেট ও পছন্দ অনুযায়ী গাড়ি খুঁজে নিন'
                  : 'Ask about BDT pricing, discounts & specs'}
              </h3>
            </div>
            <MessageSquare className="w-5 h-5 text-slate-400 shrink-0 mt-1" />
          </div>

          <div className="flex flex-wrap gap-2">
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setQuestion(item);
                  void askAdvisor(item);
                }}
                className="text-left text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                {item}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askAdvisor(question);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'বাংলা বা ইংরেজিতে আপনার প্রশ্ন লিখুন...'
                  : 'Ask in English or Bengali (e.g. best SUV under 45 Lakh)...'
              }
              className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#111418] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
            />
            <button
              type="submit"
              disabled={advisorLoading || !question.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#111418] hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              {advisorLoading
                ? lang === 'bn'
                  ? 'অপেক্ষা...'
                  : 'Thinking...'
                : lang === 'bn'
                  ? 'জিজ্ঞাসা করুন'
                  : 'Ask'}
            </button>
          </form>

          {advisorError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {advisorError}
            </div>
          )}

          {advisorAnswer && (
            <div className="rounded-lg bg-[#F6F7F8] border border-slate-200 p-4 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
              {advisorAnswer}
            </div>
          )}
        </div>

        {/* AI Side-by-Side Comparison */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#0B5D4B] mb-1">
                {lang === 'bn' ? 'এআই মডেল তুলনা' : 'AI Side-by-Side Comparison'}
              </p>
              <h3 className="text-xl font-semibold text-[#111418]">
                {lang === 'bn'
                  ? 'যেকোনো ২টি মডেলের পার্থক্য দেখুন'
                  : 'Compare any two FAW & Changan models'}
              </h3>
            </div>
            <ArrowRightLeft className="w-5 h-5 text-slate-400 shrink-0 mt-1" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="compare-first" className="block text-xs text-slate-500 mb-1">
                {lang === 'bn' ? 'প্রথম গাড়ি' : 'First Model'}
              </label>
              <select
                id="compare-first"
                value={compareFirstId}
                onChange={(e) => setCompareFirstId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#111418] focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.brand} {v.model} ({formatBdt(v.offerPriceBdt)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="compare-second" className="block text-xs text-slate-500 mb-1">
                {lang === 'bn' ? 'দ্বিতীয় গাড়ি' : 'Second Model'}
              </label>
              <select
                id="compare-second"
                value={compareSecondId}
                onChange={(e) => setCompareSecondId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#111418] focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.brand} {v.model} ({formatBdt(v.offerPriceBdt)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void runComparison()}
            disabled={compareLoading || vehicles.length < 2}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0B5D4B] hover:bg-[#094a3c] disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            {compareLoading
              ? lang === 'bn'
                ? 'বিশ্লেষণ করা হচ্ছে...'
                : 'Comparing Specifications...'
              : lang === 'bn'
                ? 'তুলনা রিপোর্ট তৈরি করুন'
                : 'Generate AI Comparison'}
          </button>

          {compareError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {compareError}
            </div>
          )}

          {verdict && (
            <div className="rounded-lg bg-[#F6F7F8] border border-slate-200 p-4 space-y-3">
              <p className="text-base font-semibold text-[#111418]">{verdict.headline}</p>
              <p className="text-sm text-slate-700 leading-relaxed">{verdict.summary}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block">
                    {lang === 'bn' ? 'সেরা মূল্য' : 'Best BDT Value'}
                  </span>
                  <span className="font-semibold text-[#0B5D4B]">{verdict.winnerValue}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    {lang === 'bn' ? 'পারফরম্যান্স' : 'Performance'}
                  </span>
                  <span className="font-semibold text-[#111418]">{verdict.winnerPerformance}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">
                    {lang === 'bn' ? 'ফ্যামিলি কমফোর্ট' : 'Family Comfort'}
                  </span>
                  <span className="font-semibold text-[#111418]">{verdict.winnerFamily}</span>
                </div>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700 pt-2 border-t border-slate-200">
                {verdict.keyDifferences.map((diff, idx) => (
                  <li key={idx}>• {diff}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
