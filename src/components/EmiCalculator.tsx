import { useMemo, useState } from 'react';
import { formatBdt, formatBdtLakh } from '../data/vehicles.ts';
import type { Language, Vehicle } from '../types/showroom.ts';

interface EmiCalculatorProps {
  vehicle: Vehicle;
  lang: Language;
  onBookTestDrive: (vehicleId: string) => void;
}

const TENURE_OPTIONS = [12, 24, 36, 48, 60];

export default function EmiCalculator({
  vehicle,
  lang,
  onBookTestDrive,
}: EmiCalculatorProps) {
  const [downPaymentPercent, setDownPaymentPercent] = useState(30);
  const [tenureMonths, setTenureMonths] = useState(48);
  const [annualRate, setAnnualRate] = useState(11.5);

  const calculation = useMemo(() => {
    const savings = vehicle.mrpBdt - vehicle.offerPriceBdt;
    const downPayment = (vehicle.offerPriceBdt * downPaymentPercent) / 100;
    const principal = Math.max(vehicle.offerPriceBdt - downPayment, 0);
    const monthlyRate = annualRate / 12 / 100;

    let monthlyEmi = 0;
    if (monthlyRate > 0 && tenureMonths > 0) {
      const factor = Math.pow(1 + monthlyRate, tenureMonths);
      monthlyEmi = (principal * monthlyRate * factor) / (factor - 1);
    } else if (tenureMonths > 0) {
      monthlyEmi = principal / tenureMonths;
    }

    return {
      savings,
      downPayment,
      principal,
      monthlyEmi,
      totalPayable: downPayment + monthlyEmi * tenureMonths,
    };
  }, [vehicle, downPaymentPercent, tenureMonths, annualRate]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Controls */}
      <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs font-medium text-[#0B5D4B] mb-1">
            {vehicle.brand} · {vehicle.trim}
          </p>
          <h3 className="text-2xl font-semibold text-[#111418]">
            {lang === 'bn'
              ? `${vehicle.model} — দাম ও মাসিক কিস্তি (BDT)`
              : `${vehicle.model} — BDT Offer & Bank EMI`}
          </h3>
        </div>

        {/* Down Payment Slider */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="down-payment-range" className="text-sm font-medium text-slate-700">
              {lang === 'bn' ? 'ডাউন পেমেন্ট (%)' : 'Down Payment (%)'}
            </label>
            <span className="text-sm font-mono tabular-nums font-semibold text-[#111418]">
              {downPaymentPercent}% ({formatBdt(calculation.downPayment)})
            </span>
          </div>
          <input
            id="down-payment-range"
            type="range"
            min={15}
            max={60}
            step={5}
            value={downPaymentPercent}
            onChange={(e) => setDownPaymentPercent(Number(e.target.value))}
            className="w-full accent-[#0B5D4B] cursor-pointer"
          />
        </div>

        {/* Tenure Buttons */}
        <div>
          <span className="block text-sm font-medium text-slate-700 mb-2">
            {lang === 'bn' ? 'কিস্তির মেয়াদ (মাস)' : 'Loan Tenure (Months)'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {TENURE_OPTIONS.map((months) => {
              const active = tenureMonths === months;
              return (
                <button
                  key={months}
                  type="button"
                  onClick={() => setTenureMonths(months)}
                  className={`px-4 py-2 rounded-lg text-sm font-mono tabular-nums font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#111418] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {months} {lang === 'bn' ? 'মাস' : 'mo'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bank Interest Rate */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="interest-rate-range" className="text-sm font-medium text-slate-700">
              {lang === 'bn' ? 'ব্যাংক লোন ইন্টারেস্ট রেট' : 'Annual Bank Interest Rate'}
            </label>
            <span className="text-sm font-mono tabular-nums font-semibold text-[#111418]">
              {annualRate.toFixed(1)}%
            </span>
          </div>
          <input
            id="interest-rate-range"
            type="range"
            min={8.5}
            max={14.5}
            step={0.5}
            value={annualRate}
            onChange={(e) => setAnnualRate(Number(e.target.value))}
            className="w-full accent-[#0B5D4B] cursor-pointer"
          />
        </div>
      </div>

      {/* Right Summary Breakdown */}
      <div className="lg:col-span-5 bg-[#111418] text-white rounded-xl p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs text-slate-400">
            {lang === 'bn' ? 'আনুমানিক মাসিক কিস্তি' : 'Estimated Monthly EMI'}
          </p>
          <p className="text-3xl sm:text-4xl font-mono tabular-nums font-semibold text-white mt-1">
            {formatBdt(calculation.monthlyEmi)}
            <span className="text-sm font-sans font-normal text-slate-400 ml-1.5">
              /{lang === 'bn' ? 'মাস' : 'mo'}
            </span>
          </p>
        </div>

        <div className="border-t border-white/10 pt-4 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">
              {lang === 'bn' ? 'আসল দাম (MRP)' : 'Regular MRP'}
            </span>
            <span className="font-mono tabular-nums line-through text-slate-400">
              {formatBdt(vehicle.mrpBdt)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">
              {lang === 'bn'
                ? `শোরুম ডিসকাউন্ট (${vehicle.discountPercent}%)`
                : `Showroom Discount (${vehicle.discountPercent}%)`}
            </span>
            <span className="font-mono tabular-nums text-[#34d399]">
              -{formatBdt(calculation.savings)}
            </span>
          </div>
          <div className="flex items-center justify-between font-medium">
            <span className="text-slate-200">
              {lang === 'bn' ? 'অফার প্রাইস (BDT)' : 'Showroom Offer Price'}
            </span>
            <span className="font-mono tabular-nums text-white">
              {formatBdt(vehicle.offerPriceBdt)} ({formatBdtLakh(vehicle.offerPriceBdt, lang)})
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">
              {lang === 'bn' ? 'ব্যাংক লোন পরিমাণ' : 'Financed Loan Amount'}
            </span>
            <span className="font-mono tabular-nums text-slate-200">
              {formatBdt(calculation.principal)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onBookTestDrive(vehicle.id)}
          className="w-full py-3 px-5 rounded-lg bg-[#0B5D4B] hover:bg-[#094a3c] text-white text-sm font-semibold transition-colors whitespace-nowrap"
        >
          {lang === 'bn'
            ? `${vehicle.model} টেস্ট ড্রাইভ বুক করুন`
            : `Book ${vehicle.model} Test Drive`}
        </button>
      </div>
    </div>
  );
}
