import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Logo from '../components/Logo';
import HeroFluidBackground from '../components/HeroFluidBackground';
import ThreeCameraScene from '../components/ThreeCameraScene';
import { Sparkles, AlertTriangle, X, Shield, Check, Plus, Trash2, ArrowRight, ArrowDown } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

export default function LandingPage() {
  const heroRef = useRef(null);
  const comparisonRef = useRef(null);
  const [comparisonVisible, setComparisonVisible] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [numPhases, setNumPhases] = useState(3);
  const [customPhases, setCustomPhases] = useState([
    { title: 'Advance Booking', pct: '30%', desc: 'Locks calendar and guarantees dates.' },
    { title: 'Pre-Event', pct: '40%', desc: 'Paid before shoot for gear and crew.' },
    { title: 'Final Handover', pct: '30%', desc: 'Inspect previews and release final balance.' }
  ]);

  const handleNumPhasesChange = (n) => {
    setNumPhases(n);
    if (n === 3) {
      setCustomPhases([
        { title: 'Advance Booking', pct: '30%', desc: 'Locks calendar and guarantees dates.' },
        { title: 'Pre-Event', pct: '40%', desc: 'Paid before shoot for gear and crew.' },
        { title: 'Final Handover', pct: '30%', desc: 'Inspect previews and release final balance.' }
      ]);
    } else if (n === 4) {
      setCustomPhases([
        { title: 'Initial Deposit', pct: '25%', desc: 'Secures booking and initial consultation.' },
        { title: 'Pre-Shoot Milestone', pct: '25%', desc: 'Covers pre-wedding or engagement shoot.' },
        { title: 'Main Event Shoot', pct: '30%', desc: 'Paid on the wedding day prior to coverage.' },
        { title: 'Final Delivery', pct: '20%', desc: 'Final album and high-res photo release.' }
      ]);
    } else if (n === 5) {
      setCustomPhases([
        { title: 'Save-the-Date', pct: '20%', desc: 'Initial retainer to lock date.' },
        { title: 'Pre-Wedding', pct: '20%', desc: 'Covers engagement session.' },
        { title: 'Wedding Day 1', pct: '20%', desc: 'Covers main ceremony coverage.' },
        { title: 'Post-Wedding', pct: '20%', desc: 'Reception and party coverage.' },
        { title: 'Final Delivery', pct: '20%', desc: 'Complete edited gallery release.' }
      ]);
    }
  };

  const addCustomPhase = () => {
    setCustomPhases([...customPhases, { title: 'New Phase', pct: '10%', desc: 'Describe phase rules.' }]);
    setNumPhases(customPhases.length + 1);
  };

  const updatePhase = (index, field, val) => {
    setCustomPhases((prev) =>
      prev.map((phase, i) => (i === index ? { ...phase, [field]: val } : phase))
    );
  };

  const removePhase = (index) => {
    if (customPhases.length <= 2) return;
    const updated = customPhases.filter((_, i) => i !== index);
    setCustomPhases(updated);
    setNumPhases(updated.length);
  };

  const parsePct = (val) => {
    const num = parseFloat(String(val).replace(/[^0-9.]/g, ''));
    return Number.isFinite(num) && num >= 0 ? num : 0;
  };

  const phasePcts = customPhases.map((p) => parsePct(p.pct));
  const totalPct =
    Math.round(phasePcts.reduce((sum, n) => sum + n, 0) * 100) / 100;
  const isTotalValid = Math.abs(totalPct - 100) < 0.01;

  const segmentColors = [
    'bg-teal-700',
    'bg-teal-500',
    'bg-teal-400',
    'bg-teal-800',
    'bg-teal-600',
    'bg-emerald-500',
  ];

  const getGridColsClass = (count) => {
    if (count <= 2) return 'grid-cols-1 sm:grid-cols-2';
    if (count === 3) return 'grid-cols-1 md:grid-cols-3';
    if (count === 4) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  };

  const comparisonRows = [
    {
      problem: "The price shrinks at album time.",
      fix: "Price locked: agreed once, no surprise discounts."
    },
    {
      problem: "Cash and UPI, nothing in writing.",
      fix: "Clear deal: scope and price recorded digitally."
    },
    {
      problem: "Months of chasing payments.",
      fix: "3 milestones: advance, progress, final delivery."
    },
    {
      problem: "Will we get what we paid for?",
      fix: "See first: 10 watermarked previews and a live photo count."
    }
  ];

  useEffect(() => {
    const target = comparisonRef.current;
    if (!target || comparisonVisible) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setComparisonVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(target);

    return () => observer.disconnect();
  }, [comparisonVisible]);

  return (
    <div className="min-h-screen bg-[#fafaf9] text-gray-800 flex flex-col">
      <Navbar />

      {/* Hero Section - Full Screen Height & Immersive */}
      <section
        ref={heroRef}
        data-nav-theme="dark"
        className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[#0B0A09] text-white"
      >
        <HeroFluidBackground containerRef={heroRef} />
        <div className="absolute inset-0 opacity-20 mix-blend-overlay pointer-events-none">
          <img
            src="https://images.unsplash.com/photo-1519741497674-611481863552?w=1920"
            alt="Indian Wedding Celebration"
            className="w-full h-full object-cover scale-105 animate-pulse duration-[10000ms]"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A09]/70 via-[#0B0A09]/25 to-transparent pointer-events-none"></div>

        <div className="relative max-w-5xl mx-auto px-4 pt-32 pb-24 sm:pt-36 sm:pb-28 text-center flex flex-col items-center z-10">
          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight max-w-4xl leading-[1.1] sm:leading-[1.1]">
            Your wedding memories, protected. <br className="hidden sm:inline" />
            <span className="text-teal-400">Your payments, guaranteed.</span>
          </h1>
          <p className="mt-8 text-lg sm:text-2xl text-stone-300 max-w-2xl font-normal leading-relaxed">
            Photographers get paid. Couples see their photos before the final handover.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
            <Link
              to="/dashboard"
              className="px-8 py-4 rounded-xl bg-teal-600 hover:bg-teal-500 font-bold text-white text-base shadow-xl shadow-teal-950/50 transition transform hover:-translate-y-0.5 text-center"
            >
              Find your nearBy Photographer.
            </Link>
          </div>
        </div>
      </section>

      {/* 2nd Section: Multi-Phase Workflow Explainer */}
      <section className="bg-white min-h-[100svh] flex flex-col justify-center pt-16 pb-12 sm:pb-16 border-b border-stone-200">
        <div className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8 sm:py-10">
          <div className="text-center max-w-3xl mx-auto">
            <span className="px-3 py-1 rounded-full bg-stone-100 text-teal-700 text-xs font-bold uppercase tracking-wider">
              Protected Workflow
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-gray-900 mt-4 tracking-tight leading-tight">
              How the Multi-Phase Workflow Works
            </h2>
            <p className="text-gray-600 text-base sm:text-lg mt-3">
              Fair and balanced for both sides — customize your milestones and payment rules.
            </p>
          </div>

          {/* Phase Selector & Add Custom Phase Row */}
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 mt-8 mb-8">
            <div className="inline-flex items-center rounded-xl bg-stone-100 p-1 border border-stone-200">
              {[3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleNumPhasesChange(num)}
                  className={`px-4 py-2 rounded-lg text-sm font-bold transition cursor-pointer ${
                    numPhases === num && customPhases.length === num
                      ? 'bg-teal-600 text-white shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {num} Phases
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={addCustomPhase}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-sm font-bold hover:bg-stone-800 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Custom Phase
            </button>
          </div>

          {/* Live Allocation Progress Bar */}
          <div className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Payment Split
              </span>
              <div className="flex items-center gap-2 text-xs font-bold">
                <span
                  className={`tabular-nums ${
                    isTotalValid ? 'text-teal-700' : 'text-amber-700'
                  }`}
                >
                  Total: {totalPct}%
                </span>
                {!isTotalValid && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {totalPct < 100
                      ? `${Math.round((100 - totalPct) * 100) / 100}% remaining`
                      : `${Math.round((totalPct - 100) * 100) / 100}% over 100%`}
                  </span>
                )}
              </div>
            </div>
            <div
              className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden flex"
              role="img"
              aria-label={`Phase payment split totaling ${totalPct}%`}
            >
              {customPhases.map((phase, idx) => {
                const pct = phasePcts[idx];
                const widthPct =
                  totalPct > 100 ? (pct / totalPct) * 100 : pct;
                if (widthPct <= 0) return null;
                return (
                  <div
                    key={idx}
                    style={{ width: `${widthPct}%` }}
                    title={`Phase ${idx + 1}: ${phase.title} (${pct}%)`}
                    className={`h-full transition-all duration-300 ${
                      segmentColors[idx % segmentColors.length]
                    } ${idx > 0 ? 'border-l border-white/70' : ''}`}
                  />
                );
              })}
            </div>
          </div>

          {/* Dynamic Grid of Phases */}
          <div className={`grid ${getGridColsClass(customPhases.length)} gap-5`}>
            {customPhases.map((phase, idx) => (
              <div
                key={idx}
                className="p-6 rounded-2xl bg-[#fafaf9] border border-stone-200 flex flex-col"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-teal-600 uppercase tracking-wider">
                    Phase {idx + 1}
                  </span>
                  {customPhases.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removePhase(idx)}
                      className="text-gray-400 hover:text-red-600 transition cursor-pointer"
                      title="Remove phase"
                      aria-label={`Remove Phase ${idx + 1}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-baseline gap-0.5 mt-2 mb-3">
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`Phase ${idx + 1} percentage`}
                    value={String(phase.pct).replace(/%/g, '').trim()}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^0-9.]/g, '');
                      updatePhase(idx, 'pct', cleaned ? `${cleaned}%` : '');
                    }}
                    className="w-20 text-4xl font-extrabold tracking-tight text-teal-700 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-teal-600 focus:outline-none tabular-nums"
                    placeholder="0"
                  />
                  <span className="text-2xl font-bold text-teal-600 select-none">
                    %
                  </span>
                </div>

                <input
                  type="text"
                  value={phase.title}
                  onChange={(e) => updatePhase(idx, 'title', e.target.value)}
                  className="w-full font-bold text-xl text-gray-900 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-teal-600 focus:outline-none mb-2 pb-0.5"
                  placeholder="Phase Title"
                />

                <textarea
                  value={phase.desc}
                  onChange={(e) => updatePhase(idx, 'desc', e.target.value)}
                  className="w-full text-sm text-gray-600 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-teal-600 focus:outline-none resize-none leading-relaxed"
                  rows={2}
                  placeholder="Phase rules and details..."
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3rd Section: Challenge in Wedding Photography Comparison Panel */}
      <section className="min-h-[100svh] flex flex-col justify-center pt-16 pb-12 sm:pb-16">
        <div className="w-full max-w-[1264px] mx-auto px-5 sm:px-8 py-8 sm:py-10">
          <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
            <h2 className="text-3xl sm:text-5xl font-extrabold text-gray-900 tracking-tight leading-tight">
              Fair to the camera. Fair to the couple.
            </h2>
            <p className="text-base sm:text-xl text-gray-600 mt-4 font-normal">
              Memories captured. Money stuck. Verbal deals break.
            </p>
          </div>

          {/* Comparison Panel */}
          <div
            ref={comparisonRef}
            className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden"
          >
            {/* Column Titles Header */}
            <div className="hidden md:grid md:grid-cols-2 bg-stone-50 border-b border-stone-200 text-xs font-bold uppercase tracking-wider">
              <div className="px-6 sm:px-8 py-5 flex items-center gap-3 text-gray-500 md:border-r border-stone-200">
                <span className="inline-block w-2.5 shrink-0" aria-hidden="true" />
                <span>Without PaySnap</span>
              </div>
              <div className="px-6 sm:px-8 py-5 flex items-center gap-3 text-teal-700">
                <span className="inline-block w-4 shrink-0" aria-hidden="true" />
                <span>With PaySnap</span>
              </div>
            </div>

            {/* Rows */}
            <div className="divide-y divide-stone-200">
              {comparisonRows.map((row, idx) => (
                <div
                  key={idx}
                  style={{
                    transitionDelay: comparisonVisible ? `${idx * 110}ms` : '0ms',
                  }}
                  className={`grid grid-cols-1 md:grid-cols-2 group transition-[opacity,transform] duration-500 ease-out motion-reduce:opacity-100 motion-reduce:translate-y-0 motion-reduce:transition-none ${
                    comparisonVisible
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 translate-y-4'
                  }`}
                >
                  {/* Left Side: Problem on soft red tint */}
                  <div className="px-6 sm:px-8 py-7 sm:py-9 bg-red-50/75 group-hover:bg-teal-50/70 transition-colors duration-150 flex flex-col md:flex-row md:items-center md:border-r border-stone-200">
                    <div className="flex items-center gap-3">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-400 shrink-0" />
                      <span className="text-base sm:text-[17px] font-medium text-gray-700">
                        {row.problem}
                      </span>
                    </div>
                    <div className="md:hidden text-red-400 mt-3 -mb-3 flex justify-center">
                      <ArrowDown className="w-4 h-4" />
                    </div>
                  </div>

                  {/* Right Side: Fix on soft green tint */}
                  <div className="px-6 sm:px-8 py-7 sm:py-9 bg-emerald-50/75 group-hover:bg-teal-50/70 transition-colors duration-150 flex items-center">
                    <div className="flex items-center gap-3 w-full">
                      <span className="hidden md:flex shrink-0 items-center justify-center">
                        <ArrowRight className="w-4 h-4 text-teal-600/70 group-hover:text-teal-700 transition-colors" />
                      </span>
                      <span className="text-base sm:text-[17px] xl:whitespace-nowrap font-bold text-gray-900">
                        {row.fix}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-stone-200 bg-white py-8 text-center text-xs text-gray-500">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Logo size="sm" showBadge={false} />
          </div>
          <div className="flex gap-4">
            <Link to="/support" className="hover:text-teal-600">Cancellation Policy</Link>
            <Link to="/pricing" className="hover:text-teal-600">Photographer Pricing</Link>
            <Link to="/support" className="hover:text-teal-600">Help & FAQs</Link>
          </div>
          <p>© {CURRENT_YEAR} PaySnap. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
