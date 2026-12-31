import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Logo from '../components/Logo';
import { Sparkles, AlertTriangle, X, Shield, Check, Plus, Trash2 } from 'lucide-react';

export default function LandingPage() {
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

  return (
    <div className="min-h-screen bg-[#fafaf9] text-gray-800 flex flex-col">
      <Navbar />

      {/* Hero Section - Full Screen Height & Immersive */}
      <section className="relative min-h-[calc(100vh-73px)] flex items-center justify-center overflow-hidden bg-stone-950 text-white">
        <div className="absolute inset-0 opacity-30 mix-blend-overlay">
          <img
            src="https://images.unsplash.com/photo-1519741497674-611481863552?w=1920"
            alt="Indian Wedding Celebration"
            className="w-full h-full object-cover scale-105 animate-pulse duration-[10000ms]"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/60 to-transparent"></div>

        <div className="relative max-w-5xl mx-auto px-4 py-24 sm:py-32 text-center flex flex-col items-center z-10">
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

      {/* The Real Problem & Solution Context */}
      <section className="py-20 px-4 max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-xs uppercase tracking-widest text-teal-600 font-bold mb-2">The Challenge in Wedding Photography</h2>
          <p className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Why both photographers & couples need clarity
          </p>
          <p className="text-sm sm:text-base text-gray-600 mt-3">
            In informal arrangements, fixed prices like ₹40,000 often get squeezed down to ₹25,000 after the shoot, or deliverables stall with no clear milestone tracking.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-8">
          <div className="bg-white rounded-3xl p-8 border border-red-200 shadow-sm relative overflow-hidden">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-5">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-3">The Common Pitfalls</h3>
            <ul className="space-y-3 text-sm text-gray-600">
              <li className="flex items-start gap-2">
                <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>Last-minute discount demands before final album hand-over.</span>
              </li>
              <li className="flex items-start gap-2">
                <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>Informal UPI/cash with no binding digital scope or locked price.</span>
              </li>
              <li className="flex items-start gap-2">
                <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>Photographers chasing clients for months after the event.</span>
              </li>
              <li className="flex items-start gap-2">
                <X className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <span>Clients uncertain if their photo count and quality will be honoured.</span>
              </li>
            </ul>
          </div>

          <div className="bg-white rounded-3xl p-8 border border-emerald-100 shadow-sm relative overflow-hidden">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-5">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-3">The PaySnap Solution</h3>
            <ul className="space-y-3 text-sm text-gray-600">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Agreed Locked Deal:</strong> Price cannot be arbitrarily discounted later.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Structured Multi-Phase:</strong> Flexible advance, milestone, and final delivery rules.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>10 Demo Previews:</strong> Customer verifies photo quality with watermarked samples.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Total Transparency:</strong> Live photo count uploaded, unlocked upon final phase.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Multi-Phase Workflow Explainer */}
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
          <div className={`grid sm:grid-cols-${Math.min(customPhases.length, 3)} md:grid-cols-${Math.min(customPhases.length, 3)} gap-6`}>
            {customPhases.map((phase, idx) => (
              <div key={idx} className="p-6 rounded-2xl bg-[#fafaf9] border border-stone-200 relative flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-teal-600 uppercase tracking-wide">
                      Phase {idx + 1} · {phase.pct}
                    </span>
                    {customPhases.length > 2 && (
                      <button
                        onClick={() => removePhase(idx)}
                        className="text-gray-400 hover:text-red-600 transition"
                        title="Remove phase"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={phase.title}
                    onChange={(e) => updatePhase(idx, 'title', e.target.value)}
                    className="w-full font-bold text-lg text-gray-900 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-teal-600 focus:outline-none mb-2 pb-0.5"
                    placeholder="Phase Title"
                  />
                  <input
                    type="text"
                    value={phase.pct}
                    onChange={(e) => updatePhase(idx, 'pct', e.target.value)}
                    className="w-20 text-xs font-semibold text-teal-700 bg-white border border-stone-200 rounded px-2 py-1 mb-3 focus:outline-none focus:border-teal-600"
                    placeholder="30%"
                  />
                  <textarea
                    value={phase.desc}
                    onChange={(e) => updatePhase(idx, 'desc', e.target.value)}
                    className="w-full text-sm text-gray-600 bg-transparent border border-transparent hover:border-stone-300 focus:border-teal-600 focus:outline-none rounded p-1 resize-none"
                    rows="3"
                    placeholder="Phase rules and details..."
                  />
                </div>
                <div className="mt-4 pt-3 border-t border-stone-200 text-[11px] text-stone-500 font-medium">
                  Customizable Rule & Milestone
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
