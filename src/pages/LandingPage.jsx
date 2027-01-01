import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Logo from '../components/Logo';
import HeroFluidBackground from '../components/HeroFluidBackground';
import ThreeCameraScene from '../components/ThreeCameraScene';
import { Sparkles, AlertTriangle, X, Shield, Check, Plus, Trash2, ArrowRight, ArrowDown } from 'lucide-react';

export default function LandingPage() {
  const heroRef = useRef(null);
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
    const updated = [...customPhases];
    updated[index][field] = val;
    setCustomPhases(updated);
  };

  const removePhase = (index) => {
    if (customPhases.length <= 2) return;
    const updated = customPhases.filter((_, i) => i !== index);
    setCustomPhases(updated);
    setNumPhases(updated.length);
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
      <section className="bg-white py-20 border-y border-stone-200">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="px-3 py-1 rounded-full bg-stone-100 text-teal-700 text-xs font-bold uppercase tracking-wider">
              Protected Workflow
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-gray-900 mt-3">
              How the Multi-Phase Workflow Works
            </h2>
            <p className="text-gray-600 text-sm sm:text-base mt-2">
              Fair and balanced for both sides — customize your milestones and payment rules.
            </p>
          </div>

          {/* Phase Selector & Customizer Option */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
            <span className="text-sm font-semibold text-gray-700">Select Number of Phases:</span>
            <div className="inline-flex rounded-xl bg-stone-100 p-1.5 border border-stone-200">
              {[3, 4, 5].map((num) => (
                <button
                  key={num}
                  onClick={() => handleNumPhasesChange(num)}
                  className={`px-4 py-2 rounded-lg text-sm font-bold transition ${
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
              onClick={addCustomPhase}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 text-white text-sm font-bold hover:bg-stone-800 transition"
            >
              <Plus className="w-4 h-4" /> Add Custom Phase
            </button>
          </div>

          {/* Dynamic Grid of Phases */}
          <div className={`grid sm:grid-cols-${Math.min(customPhases.length, 3)} md:grid-cols-${Math.min(customPhases.length, 3)} gap-8`}>
            {customPhases.map((phase, idx) => (
              <div key={idx} className="p-8 rounded-3xl bg-[#fafaf9] border border-stone-200 relative flex flex-col justify-between shadow-md">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-sm font-bold text-teal-600 uppercase tracking-wide">
                      Phase {idx + 1} · {phase.pct}
                    </span>
                    {customPhases.length > 2 && (
                      <button
                        onClick={() => removePhase(idx)}
                        className="text-gray-400 hover:text-red-600 transition"
                        title="Remove phase"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={phase.title}
                    onChange={(e) => updatePhase(idx, 'title', e.target.value)}
                    className="w-full font-bold text-2xl text-gray-900 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-teal-600 focus:outline-none mb-3 pb-1"
                    placeholder="Phase Title"
                  />
                  <input
                    type="text"
                    value={phase.pct}
                    onChange={(e) => updatePhase(idx, 'pct', e.target.value)}
                    className="w-24 text-sm font-semibold text-teal-700 bg-white border border-stone-200 rounded-lg px-3 py-2 mb-4 focus:outline-none focus:border-teal-600"
                    placeholder="30%"
                  />
                  <textarea
                    value={phase.desc}
                    onChange={(e) => updatePhase(idx, 'desc', e.target.value)}
                    className="w-full text-base text-gray-600 bg-transparent border border-transparent hover:border-stone-300 focus:border-teal-600 focus:outline-none rounded-lg p-2 resize-none leading-relaxed"
                    rows="4"
                    placeholder="Phase rules and details..."
                  />
                </div>
                <div className="mt-6 pt-5 border-t border-stone-200 text-xs text-stone-500 font-medium uppercase tracking-wider">
                  Customizable Rule & Milestone
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3rd Section: Challenge in Wedding Photography Comparison Panel */}
      <section className="py-20 px-4 max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
            Fair to the camera. Fair to the couple.
          </h2>
          <p className="text-base sm:text-lg text-gray-600 mt-3 font-normal">
            Memories captured. Money stuck. Verbal deals break.
          </p>
        </div>

        {/* Comparison Panel */}
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          {/* Column Titles Header */}
          <div className="grid grid-cols-1 md:grid-cols-2 bg-stone-50 border-b border-stone-200 text-xs font-bold uppercase tracking-wider text-gray-500 px-6 py-4">
            <div className="hidden md:block">Without PaySnap</div>
            <div className="hidden md:block">With PaySnap</div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-stone-200">
            {comparisonRows.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-2 group hover:bg-stone-50/80 transition-colors duration-150"
              >
                {/* Left Side: Problem on soft red tint */}
                <div className="p-6 sm:p-7 bg-red-50/30 flex items-center justify-between md:border-r border-stone-200">
                  <div className="flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full bg-red-400 shrink-0"></span>
                    <span className="text-sm sm:text-base font-medium text-gray-600">
                      {row.problem}
                    </span>
                  </div>
                  <div className="md:hidden text-red-400 my-2">
                    <ArrowDown className="w-4 h-4 mx-auto" />
                  </div>
                </div>

                {/* Right Side: Fix on soft green tint */}
                <div className="p-6 sm:p-7 bg-emerald-50/30 flex items-center justify-between">
                  <div className="flex items-center gap-3 w-full">
                    <span className="hidden md:flex text-teal-600 shrink-0 items-center justify-center">
                      <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-teal-600 transition-colors" />
                    </span>
                    <span className="text-sm sm:text-base font-bold text-gray-900">
                      {row.fix}
                    </span>
                  </div>
                </div>
              </div>
            ))}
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
          <p>© 2026 PaySnap. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
