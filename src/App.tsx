import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CarFront, Check, MapPin, Phone, ShieldCheck } from 'lucide-react';
import AiShowroomPanel from './components/AiShowroomPanel.tsx';
import EmiCalculator from './components/EmiCalculator.tsx';
import Showroom360Studio from './components/Showroom360Studio.tsx';
import TestDriveDrawer from './components/TestDriveDrawer.tsx';
import { PAINT_FINISHES, VEHICLES, formatBdt, formatBdtLakh } from './data/vehicles.ts';
import {
  resolveShowroomOwnerId,
  subscribePublicShowroom,
  type RemoteShowroomMeta,
} from './lib/showroomSync.ts';
import type { BodyStyle, Brand, Language, PaintFinish, Vehicle } from './types/showroom.ts';

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [ownerId] = useState<string | null>(() => resolveShowroomOwnerId());
  const [remoteMeta, setRemoteMeta] = useState<RemoteShowroomMeta | null>(null);
  const [brandFilter, setBrandFilter] = useState<'All' | Brand>('All');
  const [bodyFilter, setBodyFilter] = useState<'All' | BodyStyle>('All');
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle>(VEHICLES[0]);
  const [selectedPaint, setSelectedPaint] = useState<PaintFinish>(
    PAINT_FINISHES.find((p) => p.id === VEHICLES[0].defaultPaintId) ?? PAINT_FINISHES[0],
  );
  const [bookingDrawerOpen, setBookingDrawerOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!ownerId) return;

    const unsubscribe = subscribePublicShowroom(
      ownerId,
      (meta) => {
        setRemoteMeta(meta);
      },
      () => {
        // Gracefully keep default curated FAW & Changan catalog on transient or unpublished doc errors
      },
    );

    return () => {
      unsubscribe();
    };
  }, [ownerId]);

  const activeVehicles = useMemo(() => {
    return remoteMeta?.vehicles && remoteMeta.vehicles.length > 0
      ? remoteMeta.vehicles
      : VEHICLES;
  }, [remoteMeta]);

  useEffect(() => {
    setSelectedVehicle((prev) => {
      const matched = activeVehicles.find((v) => v.id === prev.id);
      return matched ?? activeVehicles[0];
    });
  }, [activeVehicles]);

  const filteredVehicles = useMemo(() => {
    return activeVehicles.filter((v) => {
      const brandOk = brandFilter === 'All' || v.brand === brandFilter;
      const bodyOk = bodyFilter === 'All' || v.bodyStyle === bodyFilter;
      return brandOk && bodyOk;
    });
  }, [activeVehicles, brandFilter, bodyFilter]);

  const heroVehicle = activeVehicles[0] ?? VEHICLES[0];

  const minOfferBdt = useMemo(() => {
    return activeVehicles.reduce(
      (min, v) => (v.offerPriceBdt < min ? v.offerPriceBdt : min),
      activeVehicles[0]?.offerPriceBdt ?? VEHICLES[0].offerPriceBdt,
    );
  }, [activeVehicles]);

  const maxSavingsBdt = useMemo(() => {
    return activeVehicles.reduce((max, v) => {
      const savings = Math.max(0, v.mrpBdt - v.offerPriceBdt);
      return savings > max ? savings : max;
    }, 0);
  }, [activeVehicles]);

  const dealerCompany = 'FAW Changan BD Virtual Showroom';
  const dealerPhone = remoteMeta?.phone || '+880 1700-000000 (10:00 AM – 8:00 PM)';
  const dealerAddress =
    remoteMeta?.address || 'Gulshan Avenue Flagship & Tejgaon Service Hub, Dhaka';
  const dealerWorkshop = remoteMeta?.workshop || 'Agrabad C/A Showroom & Service Center, Chattogram';

  const heroHeadline =
    remoteMeta?.showroomHeadline ||
    (lang === 'bn' ? 'FAW ও Changan গাড়ি দেখুন ৩৬০° ভিউয়ে' : 'FAW & Changan, sculpted in 360°.');

  const heroSubtitle =
    remoteMeta?.showroomSubtitle ||
    (lang === 'bn'
      ? 'বাংলাদেশের জন্য অফিশিয়াল BDT মূল্য, ক্যাশ ডিসকাউন্ট, ব্যাংক কিস্তি (EMI) এবং এআই গ্যালারি এক জায়গায়।'
      : 'Explore official BDT pricing, direct showroom discounts, interactive 360° views, and instant EMI breakdowns for Bangladesh.');

  const handleSelectVehicle = (vehicle: Vehicle, scrollToStudio = false) => {
    setSelectedVehicle(vehicle);
    const matchedPaint = PAINT_FINISHES.find((p) => p.id === vehicle.defaultPaintId);
    if (matchedPaint) setSelectedPaint(matchedPaint);
    if (scrollToStudio) {
      document.getElementById('studio-360')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#111418]">
      {/* Top Bar Contract: Brand wordmark — 4 single-line nav links — 1 primary CTA */}
      <header className="sticky top-0 z-40 bg-white/95 border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-base sm:text-lg font-display font-bold tracking-tight text-[#111418] whitespace-nowrap shrink-0"
          >
            FAW Changan BD <span className="hidden sm:inline">Virtual Showroom</span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#lineup"
              className="hover:text-[#111418] transition-colors whitespace-nowrap shrink-0"
            >
              {lang === 'bn' ? 'গাড়ির তালিকা' : 'Lineup'}
            </a>
            <a
              href="#studio-360"
              className="hover:text-[#111418] transition-colors whitespace-nowrap shrink-0"
            >
              {lang === 'bn' ? '৩৬০° স্টুডিও' : '360° Studio'}
            </a>
            <a
              href="#ai-gallery"
              className="hover:text-[#111418] transition-colors whitespace-nowrap shrink-0"
            >
              {lang === 'bn' ? 'এআই গ্যালারি' : 'AI Gallery'}
            </a>
            <a
              href="#emi-offers"
              className="hover:text-[#111418] transition-colors whitespace-nowrap shrink-0"
            >
              {lang === 'bn' ? 'দাম ও ইএমআই' : 'EMI & Offers'}
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setBookingDrawerOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#0B5D4B] hover:bg-[#094a3c] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'bn' ? 'টেস্ট ড্রাইভ বুক করুন' : 'Book Test Drive'}
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Storefront Campaign */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 pb-14 sm:pt-12 sm:pb-18">
          {/* Language Switch & Showroom Marker Bar (outside Top Bar Contract) */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'FAW Bestune ও Changan বাংলাদেশ · শোরুম অফার মূল্য (BDT)'
                : 'Authorized FAW Bestune & Changan Bangladesh · Official BDT Showroom'}
            </p>
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/80">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'en'
                    ? 'bg-white text-[#111418] shadow-sm'
                    : 'text-slate-600 hover:text-[#111418]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'bn'
                    ? 'bg-white text-[#111418] shadow-sm'
                    : 'text-slate-600 hover:text-[#111418]'
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between bg-white rounded-xl border border-slate-200 p-6 sm:p-8">
              <div className="space-y-4">
                <p className="text-xs font-medium text-[#0B5D4B]">
                  {lang === 'bn' ? 'অফিশিয়াল ডিজিটাল শোরুম' : '2026 Digital Showroom'}
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-display font-bold tracking-tight text-[#111418] leading-[1.12] [text-wrap:balance]">
                  {heroHeadline}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {heroSubtitle}
                </p>
              </div>

              <div className="pt-8 space-y-5">
                <div className="flex items-baseline justify-between border-t border-slate-200 pt-4">
                  <span className="text-xs text-slate-500">
                    {lang === 'bn' ? 'সর্বনিম্ন অফার মূল্য' : 'Lineup Starting Offer'}
                  </span>
                  <span className="text-lg font-mono tabular-nums font-semibold text-[#111418]">
                    {formatBdt(minOfferBdt)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#studio-360"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#111418] hover:bg-slate-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    {lang === 'bn' ? '৩৬০° স্টুডিও দেখুন' : 'Open 360° Studio'}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="#lineup"
                    className="inline-flex items-center px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    {lang === 'bn' ? 'দাম ও ডিসকাউন্ট' : 'View BDT Offers'}
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl overflow-hidden bg-[#111418] relative min-h-[300px]">
              {failedImages[`hero-${heroVehicle.id}`] ? (
                <div className="w-full h-full min-h-[300px] flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 text-slate-300 p-8">
                  <CarFront className="w-14 h-14 mb-3 text-slate-400" />
                  <p className="text-base font-medium">
                    {heroVehicle.brand} {heroVehicle.model}
                  </p>
                </div>
              ) : (
                <img
                  src={heroVehicle.image}
                  alt={`${heroVehicle.brand} ${heroVehicle.model}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [`hero-${heroVehicle.id}`]: true }))
                  }
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-6 sm:p-8">
                <p className="text-xs text-slate-300">
                  {heroVehicle.brand} · {heroVehicle.trim} · {heroVehicle.discountPercent}%{' '}
                  {lang === 'bn' ? 'ডিসকাউন্ট' : 'Showroom Discount'}
                </p>
                <div className="flex flex-wrap items-baseline justify-between gap-4 mt-1">
                  <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
                    {heroVehicle.model}
                  </h2>
                  <p className="text-xl font-mono tabular-nums font-semibold text-[#34d399]">
                    {formatBdt(heroVehicle.offerPriceBdt)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column Showroom Assurance Strip below hero split */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            {[
              {
                label: lang === 'bn' ? 'অফিশিয়াল ওয়ারেন্টি' : 'Factory Warranty',
                value: lang === 'bn' ? '৫ বছর / ১,০০,০০০ কি.মি.' : '5 Years / 100,000 km',
              },
              {
                label: lang === 'bn' ? 'ক্যাশ ডিসকাউন্ট' : 'Showroom Cash Offer',
                value:
                  maxSavingsBdt > 0
                    ? `${lang === 'bn' ? 'সর্বোচ্চ' : 'Up to'} ${formatBdtLakh(maxSavingsBdt, lang)} ${lang === 'bn' ? 'ছাড়' : 'Off'}`
                    : lang === 'bn'
                      ? 'স্পেশাল শোরুম অফার'
                      : 'Direct Showroom Offer',
              },
              {
                label: lang === 'bn' ? 'ব্যাংক লোন সুবিধা' : 'Bank Financing',
                value: lang === 'bn' ? '৬০ মাস পর্যন্ত কিস্তি' : 'Up to 60 Months EMI',
              },
              {
                label: lang === 'bn' ? 'মডেল সংখ্যা' : 'Available Lineup',
                value:
                  lang === 'bn'
                    ? `${activeVehicles.length}টি FAW ও Changan`
                    : `${activeVehicles.length} FAW & Changan Models`,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-white rounded-xl border border-slate-200 px-5 py-4"
              >
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="text-sm sm:text-base font-semibold text-[#111418] mt-1 tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 1: FAW & Changan BDT Lineup */}
        <section id="lineup" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 border-t border-slate-200">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-[#0B5D4B] mb-1">
                {lang === 'bn' ? 'দাম ও ডিসকাউন্ট তালিকা' : 'BDT Pricing & Offers'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#111418]">
                {lang === 'bn' ? 'FAW ও Changan কালেকশন' : 'FAW & Changan Lineup'}
              </h2>
            </div>

            {/* Interactive Brand & Body Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg">
                {(['All', 'Changan', 'FAW'] as const).map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => setBrandFilter(brand)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      brandFilter === brand
                        ? 'bg-white text-[#111418] shadow-sm'
                        : 'text-slate-600 hover:text-[#111418]'
                    }`}
                  >
                    {brand === 'All' ? (lang === 'bn' ? 'সব ব্র্যান্ড' : 'All Brands') : brand}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg">
                {(['All', 'SUV', 'Crossover', 'Sedan'] as const).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setBodyFilter(style)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      bodyFilter === style
                        ? 'bg-white text-[#111418] shadow-sm'
                        : 'text-slate-600 hover:text-[#111418]'
                    }`}
                  >
                    {style === 'All' ? (lang === 'bn' ? 'সব ধরন' : 'All Types') : style}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredVehicles.length === 0 ? (
            <div className="rounded-xl bg-white border border-slate-200 p-10 text-center">
              <p className="text-sm text-slate-600">
                {lang === 'bn'
                  ? 'এই ফিল্টারে কোনো মডেল পাওয়া যায়নি।'
                  : 'No models match this brand and body filter.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setBrandFilter('All');
                  setBodyFilter('All');
                }}
                className="mt-3 px-4 py-2 rounded-lg bg-[#111418] text-white text-xs font-medium"
              >
                {lang === 'bn' ? 'সব মডেল দেখুন' : 'Reset Filters'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredVehicles.map((vehicle) => {
                const savings = Math.max(0, vehicle.mrpBdt - vehicle.offerPriceBdt);
                const isSelected = vehicle.id === selectedVehicle.id;
                const imgFailed = failedImages[vehicle.id];
                return (
                  <article
                    key={vehicle.id}
                    className={`bg-white rounded-xl overflow-hidden border transition-all flex flex-col ${
                      isSelected
                        ? 'border-[#0B5D4B] ring-1 ring-[#0B5D4B]'
                        : 'border-slate-200 hover:-translate-y-0.5 hover:border-slate-300'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full bg-[#111418] overflow-hidden">
                      {imgFailed ? (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 text-slate-300 p-4">
                          <CarFront className="w-10 h-10 mb-2 text-slate-400" />
                          <span className="text-sm font-medium">
                            {vehicle.brand} {vehicle.model}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={vehicle.image}
                          alt={`${vehicle.brand} ${vehicle.model}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [vehicle.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <p className="text-xs text-slate-500">
                          {vehicle.brand} · {vehicle.bodyStyle} · {vehicle.specs.power}
                        </p>
                        <h3 className="text-lg font-display font-semibold text-[#111418] mt-1">
                          {vehicle.model}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                          {lang === 'bn' ? vehicle.taglineBn : vehicle.taglineEn}
                        </p>
                      </div>

                      <div className="space-y-3 pt-3 border-t border-slate-100">
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            {vehicle.mrpBdt > vehicle.offerPriceBdt && (
                              <p className="text-xs text-slate-400 line-through font-mono tabular-nums">
                                {formatBdt(vehicle.mrpBdt)}
                              </p>
                            )}
                            <p className="text-lg font-mono tabular-nums font-semibold text-[#111418]">
                              {formatBdt(vehicle.offerPriceBdt)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-medium text-[#0B5D4B] tabular-nums">
                              {vehicle.discountPercent}% {lang === 'bn' ? 'ছাড়' : 'Off'}
                            </p>
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {formatBdtLakh(savings, lang)} {lang === 'bn' ? 'সাশ্রয়' : 'saved'}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectVehicle(vehicle, true)}
                            className="py-2 px-3 rounded-lg bg-[#111418] hover:bg-slate-800 text-white text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            {lang === 'bn' ? '৩৬০° দেখুন' : 'Inspect 360°'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleSelectVehicle(vehicle, false);
                              setBookingDrawerOpen(true);
                            }}
                            className="py-2 px-3 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap"
                          >
                            {lang === 'bn' ? 'টেস্ট ড্রাইভ' : 'Book Drive'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: Interactive 360° 3D Studio */}
        <section id="studio-360" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 border-t border-slate-200">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-medium text-[#0B5D4B] mb-1">
                {lang === 'bn' ? 'ইন্টারঅ্যাক্টিভ ৩ডি স্টুডিও' : 'Interactive 360° Studio'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#111418]">
                {lang === 'bn'
                  ? 'আঙুল বা মাউস দিয়ে ৩৬০° ঘুরিয়ে ও রঙ বদলে দেখুন'
                  : 'Rotate 360° & customize exterior finish'}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {activeVehicles.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => handleSelectVehicle(v, false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    v.id === selectedVehicle.id
                      ? 'bg-[#0B5D4B] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {v.brand} {v.model}
                </button>
              ))}
            </div>
          </div>

          <Showroom360Studio
            vehicle={selectedVehicle}
            selectedPaint={selectedPaint}
            onSelectPaint={setSelectedPaint}
            lang={lang}
          />

          {/* Selected Model Technical Specs & Highlights */}
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6">
              <h3 className="text-base font-semibold text-[#111418] mb-3">
                {selectedVehicle.brand} {selectedVehicle.model} —{' '}
                {lang === 'bn' ? 'মূল বৈশিষ্ট্য' : 'Key Highlights'}
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {(lang === 'bn' ? selectedVehicle.highlightsBn : selectedVehicle.highlightsEn).map(
                  (highlight) => (
                    <li key={highlight} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#0B5D4B] shrink-0 mt-0.5" />
                      <span>{highlight}</span>
                    </li>
                  ),
                )}
              </ul>
            </div>

            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: lang === 'bn' ? 'ইঞ্জিন' : 'Engine', val: selectedVehicle.specs.engine },
                { label: lang === 'bn' ? 'পাওয়ার' : 'Power', val: selectedVehicle.specs.power },
                { label: lang === 'bn' ? 'টর্ক' : 'Torque', val: selectedVehicle.specs.torque },
                { label: lang === 'bn' ? 'গিয়ারবক্স' : 'Transmission', val: selectedVehicle.specs.transmission },
                { label: lang === 'bn' ? 'ড্রাইভ' : 'Drivetrain', val: selectedVehicle.specs.drivetrain },
                { label: lang === 'bn' ? 'মাইলেজ' : 'Fuel Economy', val: selectedVehicle.specs.fuelEconomy },
                { label: lang === 'bn' ? 'আসন' : 'Seating', val: selectedVehicle.specs.seating },
                { label: lang === 'bn' ? 'ওয়ারেন্টি' : 'Warranty', val: selectedVehicle.specs.warranty },
              ].map((spec) => (
                <div key={spec.label} className="border-b border-slate-100 pb-2">
                  <p className="text-xs text-slate-500">{spec.label}</p>
                  <p className="text-sm font-semibold text-[#111418] mt-0.5 tabular-nums">
                    {spec.val}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: AI Gallery & Smart Comparison */}
        <section id="ai-gallery" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 border-t border-slate-200">
          <AiShowroomPanel
            vehicles={activeVehicles}
            selectedVehicle={selectedVehicle}
            onSelectVehicle={(v) => handleSelectVehicle(v, true)}
            lang={lang}
          />
        </section>

        {/* Section 4: BDT Offer & Bank EMI Calculator */}
        <section id="emi-offers" className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 border-t border-slate-200">
          <div className="mb-6">
            <p className="text-xs font-medium text-[#0B5D4B] mb-1">
              {lang === 'bn' ? 'ফিন্যান্স ও কিস্তি পরিকল্পনা' : 'BDT Finance Calculator'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#111418]">
              {lang === 'bn'
                ? 'সহজ ব্যাংক কিস্তি (EMI) ও ডিসকাউন্ট হিসাব করুন'
                : 'Calculate Monthly Bank EMI in BDT'}
            </h2>
          </div>

          <EmiCalculator
            vehicle={selectedVehicle}
            lang={lang}
            onBookTestDrive={() => setBookingDrawerOpen(true)}
          />
        </section>
      </main>

      {/* Clean Customer-Only Footer */}
      <footer className="bg-[#111418] text-slate-300 mt-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <p className="text-lg font-display font-bold text-white">{dealerCompany}</p>
            <p className="text-sm text-slate-400 mt-2 leading-relaxed">
              {lang === 'bn'
                ? 'FAW Bestune ও Changan-এর অফিশিয়াল ডিজিটাল শোরুম। সকল মূল্য বাংলাদেশি টাকায় (BDT) প্রদর্শিত।'
                : 'Customer Digital Showroom for FAW Bestune & Changan vehicles in Bangladesh. All pricing in BDT (৳).'}
            </p>
          </div>

          <div className="space-y-2 text-sm">
            <p className="font-semibold text-white">
              {lang === 'bn' ? 'শোরুম ঠিকানা' : 'Experience Centers'}
            </p>
            <p className="flex items-start gap-2 text-slate-400">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{dealerAddress}</span>
            </p>
            <p className="flex items-start gap-2 text-slate-400">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{dealerWorkshop}</span>
            </p>
          </div>

          <div className="space-y-2 text-sm">
            <p className="font-semibold text-white">
              {lang === 'bn' ? 'কাস্টমার সহায়তা' : 'Customer Concierge'}
            </p>
            <p className="flex items-center gap-2 text-slate-400">
              <Phone className="w-4 h-4 shrink-0" />
              <span>{dealerPhone}</span>
            </p>
            <p className="flex items-center gap-2 text-slate-400">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>5-Year Official Manufacturer Warranty</span>
            </p>
          </div>
        </div>
      </footer>

      <TestDriveDrawer
        open={bookingDrawerOpen}
        onClose={() => setBookingDrawerOpen(false)}
        defaultVehicleId={selectedVehicle.id}
        vehicles={activeVehicles}
        ownerId={ownerId}
        dealerAddress={remoteMeta?.address}
        lang={lang}
      />
    </div>
  );
}
