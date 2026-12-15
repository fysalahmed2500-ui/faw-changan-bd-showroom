import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { formatBdt } from '../data/vehicles.ts';
import { submitShowroomInquiry, type InquiryIntent } from '../lib/showroomSync.ts';
import type { Language, TestDriveBooking, Vehicle } from '../types/showroom.ts';

interface TestDriveDrawerProps {
  open: boolean;
  onClose: () => void;
  defaultVehicleId: string;
  vehicles: Vehicle[];
  ownerId: string | null;
  dealerAddress?: string;
  lang: Language;
}

const STORAGE_KEY = 'opus_showroom_bookings_v1';

const DEFAULT_BRANCHES = [
  'Gulshan Avenue Flagship, Dhaka',
  'Tejgaon Industrial Showroom, Dhaka',
  'Agrabad Experience Center, Chattogram',
];

const INTENTS: { value: InquiryIntent; labelEn: string; labelBn: string }[] = [
  { value: 'Test Drive', labelEn: 'Test Drive', labelBn: 'টেস্ট ড্রাইভ' },
  { value: 'Quotation', labelEn: 'Quotation', labelBn: 'দরপত্র (কোটেশন)' },
  { value: 'Callback', labelEn: 'Call Back', labelBn: 'কল-ব্যাক' },
];

export default function TestDriveDrawer({
  open,
  onClose,
  defaultVehicleId,
  vehicles,
  ownerId,
  dealerAddress,
  lang,
}: TestDriveDrawerProps) {
  const branches = dealerAddress?.trim()
    ? [dealerAddress.trim(), ...DEFAULT_BRANCHES.filter((b) => b !== dealerAddress.trim())]
    : DEFAULT_BRANCHES;

  const [intent, setIntent] = useState<InquiryIntent>('Test Drive');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [vehicleId, setVehicleId] = useState(defaultVehicleId);
  const [preferredDate, setPreferredDate] = useState('');
  const [showroomBranch, setShowroomBranch] = useState(branches[0]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<TestDriveBooking | null>(null);
  const [savedBookings, setSavedBookings] = useState<TestDriveBooking[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as TestDriveBooking[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (defaultVehicleId) {
      setVehicleId(defaultVehicleId);
    }
  }, [defaultVehicleId]);

  useEffect(() => {
    if (dealerAddress?.trim()) {
      setShowroomBranch(dealerAddress.trim());
    }
  }, [dealerAddress]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim() || submitting) return;

    const chosen = vehicles.find((v) => v.id === vehicleId) ?? vehicles[0];
    if (!chosen) return;

    const inquiryId = `INQ_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
    const dateLabel = preferredDate || 'Next Available Slot';
    const combinedNotes = [
      preferredDate ? `Date: ${preferredDate}` : '',
      `Branch: ${showroomBranch}`,
      notes.trim(),
    ]
      .filter(Boolean)
      .join(' | ');

    setSubmitting(true);
    setSubmitError(null);

    try {
      if (ownerId) {
        await submitShowroomInquiry(ownerId, {
          id: inquiryId,
          custName: customerName.trim(),
          custPhone: phone.trim(),
          businessType: businessType.trim() || undefined,
          vehId: chosen.id,
          vehTitle: `${chosen.brand} ${chosen.model}`,
          intent,
          notes: combinedNotes,
        });
      }

      const booking: TestDriveBooking = {
        id: inquiryId,
        customerName: customerName.trim(),
        phone: phone.trim(),
        businessType: businessType.trim() || undefined,
        intent,
        vehicleId: chosen.id,
        vehicleLabel: `${chosen.brand} ${chosen.model} (${formatBdt(chosen.offerPriceBdt)})`,
        preferredDate: dateLabel,
        showroomBranch,
        notes: notes.trim(),
        createdAt: new Date().toISOString(),
      };

      const next = [booking, ...savedBookings].slice(0, 5);
      setSavedBookings(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      setConfirmedBooking(booking);
      setCustomerName('');
      setPhone('');
      setBusinessType('');
      setNotes('');
    } catch {
      setSubmitError(
        lang === 'bn'
          ? 'দুঃখিত, এই মুহূর্তে বুকিং পাঠানো যায়নি। শোরুম লিংক ও ইন্টারনেট সংযোগ যাচাই করে আবার চেষ্টা করুন।'
          : 'Unable to submit your inquiry right now. Please verify your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label="Book Test Drive"
    >
      <div className="w-full max-w-md bg-white h-full overflow-y-auto p-6 sm:p-8 flex flex-col justify-between shadow-2xl">
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-[#0B5D4B]">
                {lang === 'bn' ? 'কাস্টমার অ্যাপয়েন্টমেন্ট' : 'Customer Showroom Visit'}
              </p>
              <h2 className="text-xl font-semibold text-[#111418]">
                {lang === 'bn' ? 'টেস্ট ড্রাইভ বা কোটেশন অনুরোধ' : 'Book Drive or Request Quote'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmedBooking(null);
                setSubmitError(null);
                onClose();
              }}
              aria-label="Close"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {confirmedBooking ? (
            <div className="mt-6 space-y-5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 space-y-2">
                <div className="flex items-center gap-2 text-[#0B5D4B] font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? `অনুরোধ গৃহীত হয়েছে — #${confirmedBooking.id.slice(-6)}`
                      : `Request #${confirmedBooking.id.slice(-6)} Confirmed`}
                  </span>
                </div>
                <p className="text-sm text-slate-700">
                  {confirmedBooking.intent} · {confirmedBooking.vehicleLabel}
                </p>
                <p className="text-xs text-slate-600">
                  {confirmedBooking.showroomBranch} · {confirmedBooking.preferredDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmedBooking(null)}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {lang === 'bn' ? 'আরেকটি অনুরোধ পাঠান' : 'Submit Another Request'}
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
              <div>
                <span className="block text-xs font-medium text-slate-600 mb-1.5">
                  {lang === 'bn' ? 'সেবার ধরন' : 'Request Type'}
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                  {INTENTS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setIntent(item.value)}
                      className={`py-2 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        intent === item.value
                          ? 'bg-white text-[#111418] shadow-sm'
                          : 'text-slate-600 hover:text-[#111418]'
                      }`}
                    >
                      {lang === 'bn' ? item.labelBn : item.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="td-name" className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'bn' ? 'আপনার নাম *' : 'Full Name *'}
                </label>
                <input
                  id="td-name"
                  type="text"
                  required
                  maxLength={160}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: রাফি আহমেদ' : 'e.g. Rafi Ahmed'}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#111418] focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="td-phone" className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
                  </label>
                  <input
                    id="td-phone"
                    type="tel"
                    required
                    maxLength={40}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XX-XXXXXX"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#111418] focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
                  />
                </div>
                <div>
                  <label htmlFor="td-business" className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'bn' ? 'পেশা / প্রতিষ্ঠান' : 'Company / Profession'}
                  </label>
                  <input
                    id="td-business"
                    type="text"
                    maxLength={120}
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    placeholder={lang === 'bn' ? 'ব্যক্তিগত / কর্পোরেট' : 'Personal / Corporate'}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#111418] focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="td-vehicle" className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'bn' ? 'পছন্দের গাড়ি' : 'Preferred Model'}
                </label>
                <select
                  id="td-vehicle"
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#111418] focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.brand} {v.model} — {formatBdt(v.offerPriceBdt)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="td-date" className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'bn' ? 'তারিখ' : 'Preferred Date'}
                  </label>
                  <input
                    id="td-date"
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-[#111418] focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
                  />
                </div>
                <div>
                  <label htmlFor="td-branch" className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'bn' ? 'শোরুম শাখা' : 'Showroom Branch'}
                  </label>
                  <select
                    id="td-branch"
                    value={showroomBranch}
                    onChange={(e) => setShowroomBranch(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#111418] focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
                  >
                    {branches.map((branch) => (
                      <option key={branch} value={branch}>
                        {branch}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="td-notes" className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'bn' ? 'বিশেষ কোনো প্রশ্ন (ঐচ্ছিক)' : 'Notes (Optional)'}
                </label>
                <textarea
                  id="td-notes"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'যেমন: ব্যাংক লোন বা এক্সচেঞ্জ অফার জানতে চাই'
                      : 'e.g. Interested in bank loan options'
                  }
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-[#111418] focus:outline-none focus:ring-2 focus:ring-[#0B5D4B]"
                />
              </div>

              {submitError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-5 rounded-lg bg-[#0B5D4B] hover:bg-[#094a3c] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                {submitting
                  ? lang === 'bn'
                    ? 'পাঠানো হচ্ছে...'
                    : 'Submitting...'
                  : lang === 'bn'
                    ? 'অনুরোধ নিশ্চিত করুন'
                    : 'Confirm Request'}
              </button>
            </form>
          )}

          {savedBookings.length > 0 && (
            <div className="mt-8 pt-6 border-t border-slate-200">
              <p className="text-xs font-medium text-slate-500 mb-3">
                {lang === 'bn' ? 'আপনার সাম্প্রতিক অনুরোধ' : 'Your Recent Inquiries'}
              </p>
              <div className="space-y-2.5">
                {savedBookings.map((b) => (
                  <div key={b.id} className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs">
                    <div className="flex items-center justify-between font-semibold text-[#111418]">
                      <span>#{b.id.slice(-6)} · {b.intent ?? 'Test Drive'}</span>
                      <span className="text-[#0B5D4B]">{b.preferredDate}</span>
                    </div>
                    <p className="text-slate-700 mt-1">{b.vehicleLabel}</p>
                    <p className="text-slate-500 mt-0.5">{b.showroomBranch}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-400 pt-6">
          {lang === 'bn'
            ? 'FAW Changan BD Virtual Showroom — কাস্টমার বুকিং পোর্টাল।'
            : 'FAW Changan BD Virtual Showroom — Customer Appointment Portal.'}
        </p>
      </div>
    </div>
  );
}
