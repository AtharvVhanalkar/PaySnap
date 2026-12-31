import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  photographers as fallbackPhotographers,
  customers as fallbackCustomers,
  bookings as initialBookings,
  paymentPhases as initialPhases,
} from '../data/mockData';
import { apiRequest, uploadScreenshotFile } from '../api/client';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

const AppContext = createContext();

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('paysnap_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [photographers, setPhotographers] = useState(fallbackPhotographers);
  const [customers, setCustomers] = useState(fallbackCustomers);
  const [bookings, setBookings] = useState(initialBookings);
  const [phases, setPhases] = useState(initialPhases);
  const [backendConnected, setBackendConnected] = useState(false);
  const [supabaseUser, setSupabaseUser] = useState(null);

  // Hydrate initial state from backend SQLite database
  useEffect(() => {
    let active = true;
    apiRequest('/api/bootstrap')
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.photographers)) setPhotographers(data.photographers);
        if (Array.isArray(data.customers)) setCustomers(data.customers);
        if (Array.isArray(data.bookings)) setBookings(data.bookings);
        if (Array.isArray(data.phases)) setPhases(data.phases);
        setBackendConnected(true);
      })
      .catch(() => {
        // Fallback to local mock data if backend is unavailable
        if (active) setBackendConnected(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const persistUser = (user) => {
    setCurrentUser(user);
    try {
      if (user) {
        localStorage.setItem('paysnap_user', JSON.stringify(user));
      } else {
        localStorage.removeItem('paysnap_user');
      }
    } catch {
      // ignore storage errors
    }
  };

  const login = (type, id) => persistUser({ type, id });
  const logout = async () => {
    persistUser(null);
    setSupabaseUser(null);
    try {
      localStorage.removeItem('paysnap_oauth_role');
      if (isSupabaseConfigured && supabase) {
        await supabase.auth.signOut();
      }
    } catch {
      // ignore signout errors
    }
  };

  // Sync a Supabase OAuth user into PaySnap customer/photographer state
  const syncSupabaseUser = async (authUser) => {
    if (!authUser?.email) return;
    setSupabaseUser(authUser);

    let role = 'customer';
    try {
      role = localStorage.getItem('paysnap_oauth_role') || 'customer';
    } catch {
      role = 'customer';
    }

    const email = authUser.email;
    const name =
      authUser.user_metadata?.full_name ||
      authUser.user_metadata?.name ||
      email.split('@')[0];
    const avatarUrl = authUser.user_metadata?.avatar_url || '';

    try {
      const res = await apiRequest('/api/auth/oauth', {
        method: 'POST',
        body: JSON.stringify({ role, email, name, avatarUrl }),
      });
      if (res.customer) {
        setCustomers((prev) =>
          prev.some((c) => c.id === res.customer.id) ? prev : [...prev, res.customer]
        );
      }
      if (res.photographer) {
        setPhotographers((prev) =>
          prev.some((p) => p.id === res.photographer.id) ? prev : [...prev, res.photographer]
        );
      }
      persistUser(res.user);
    } catch {
      // Fallback if Express backend is offline: register locally in memory
      if (role === 'photographer') {
        const existing = photographers.find(
          (p) => p.email?.toLowerCase() === email.toLowerCase()
        );
        if (existing) {
          persistUser({ type: 'photographer', id: existing.id });
        } else {
          const id = 'p_' + Date.now();
          const newStudio = {
            id,
            shop_name: `${name}'s Studio`,
            owner_name: name,
            email,
            phone: '',
            avg_price_per_day: 25000,
            rating: 5.0,
            review_count: 0,
            location: { lat: 18.5204, lng: 73.8567, area: 'Pune' },
            distance_km: 1.5,
            styles: ['Candid', 'Cinematic'],
            portfolio_images: [
              'https://images.unsplash.com/photo-1519741497674-611481863552?w=800',
            ],
            cover_image: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1200',
            profile_photo: avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
            packages: [
              { id: `pkg_${id}_1`, name: 'Silver', price: 25000, items: ['8 hours shoot', '500 edited photos'] },
            ],
            reviews: [],
            founding_member: true,
          };
          setPhotographers((prev) => [...prev, newStudio]);
          persistUser({ type: 'photographer', id });
        }
      } else {
        const existing = customers.find(
          (c) => c.email?.toLowerCase() === email.toLowerCase()
        );
        if (existing) {
          persistUser({ type: 'customer', id: existing.id });
        } else {
          const id = 'c_' + Date.now();
          const newCustomer = {
            id,
            name,
            email,
            phone: '',
            city: 'Pune, Maharashtra',
            profile_photo: avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200',
          };
          setCustomers((prev) => [...prev, newCustomer]);
          persistUser({ type: 'customer', id });
        }
      }
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user && !localStorage.getItem('paysnap_user')) {
        syncSupabaseUser(session.user);
      } else if (session?.user) {
        setSupabaseUser(session.user);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        const isGoogleOAuth = session.user.app_metadata?.provider === 'google';
        if (isGoogleOAuth || !localStorage.getItem('paysnap_user')) {
          syncSupabaseUser(session.user);
        }
      } else if (event === 'SIGNED_OUT') {
        setSupabaseUser(null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = async (role = 'customer') => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env.local file.'
      );
    }

    try {
      localStorage.setItem('paysnap_oauth_role', role);
    } catch {
      // ignore storage errors
    }

    const redirectUrl = `${window.location.origin}/login${
      role === 'photographer' ? '?tab=photographer' : ''
    }`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }
  };

  // Backend Auth Actions
  const signInCustomer = async (emailOrPhone, password) => {
    const res = await apiRequest('/api/auth/customer/signin', {
      method: 'POST',
      body: JSON.stringify({ emailOrPhone, password }),
    });
    if (isSupabaseConfigured && supabase && emailOrPhone.includes('@')) {
      supabase.auth.signInWithPassword({ email: emailOrPhone.trim(), password }).catch(() => {});
    }
    if (res.customer) {
      setCustomers((prev) =>
        prev.some((c) => c.id === res.customer.id) ? prev : [...prev, res.customer]
      );
    }
    persistUser(res.user);
    return res;
  };

  // Send real Email OTP via Supabase Auth (no fake/exposed OTP)
  const sendEmailVerificationOtp = async (email, metadata = {}) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase Auth is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: true,
        data: metadata,
      },
    });
    if (error) {
      throw new Error(error.message);
    }
    return { ok: true };
  };

  const verifyEmailOtpAndSetPassword = async (email, otp, password) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase Auth is not configured.');
    }
    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: otp.trim(),
      type: 'email',
    });
    if (error || !data?.session) {
      throw new Error(error?.message || 'Invalid or expired verification OTP.');
    }
    if (password) {
      await supabase.auth.updateUser({ password }).catch(() => {});
    }
    return data;
  };

  const registerCustomer = async ({ fullName, email, phone, password, otp }) => {
    await verifyEmailOtpAndSetPassword(email, otp, password);
    const res = await apiRequest('/api/auth/customer/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName,
        email,
        phone,
        password,
        verifiedBySupabase: true,
      }),
    });
    if (res.customer) {
      setCustomers((prev) =>
        prev.some((c) => c.id === res.customer.id) ? prev : [...prev, res.customer]
      );
    }
    persistUser(res.user);
    return res;
  };

  const signInPhotographer = async (emailOrPhone, password) => {
    const res = await apiRequest('/api/auth/photographer/signin', {
      method: 'POST',
      body: JSON.stringify({ emailOrPhone, password }),
    });
    if (isSupabaseConfigured && supabase && emailOrPhone.includes('@')) {
      supabase.auth.signInWithPassword({ email: emailOrPhone.trim(), password }).catch(() => {});
    }
    if (res.photographer) {
      setPhotographers((prev) =>
        prev.some((p) => p.id === res.photographer.id) ? prev : [...prev, res.photographer]
      );
    }
    persistUser(res.user);
    return res;
  };

  const registerPhotographer = async (form) => {
    await verifyEmailOtpAndSetPassword(form.email, form.otp, form.password);
    const res = await apiRequest('/api/auth/photographer/register', {
      method: 'POST',
      body: JSON.stringify({ ...form, verifiedBySupabase: true }),
    });
    if (res.photographer) {
      setPhotographers((prev) => [...prev, res.photographer]);
    }
    persistUser(res.user);
    return res;
  };

  const updateCustomerProfile = async (customerId, updates) => {
    setCustomers((prev) =>
      prev.map((c) => (c.id === customerId ? { ...c, ...updates } : c))
    );
    try {
      const updated = await apiRequest(`/api/customers/${customerId}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      setCustomers((prev) => prev.map((c) => (c.id === customerId ? updated : c)));
      return updated;
    } catch {
      return null;
    }
  };

  const uploadScreenshot = async (file) => {
    try {
      const res = await uploadScreenshotFile(file);
      return res.url;
    } catch {
      return URL.createObjectURL(file);
    }
  };

  const submitSupportTicket = async (payload) => {
    return apiRequest('/api/support/tickets', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        userId: currentUser?.id || null,
        userType: currentUser?.type || null,
      }),
    });
  };

  const getPhotographer = (id) => photographers.find((p) => p.id === id);
  const getCustomer = (id) => customers.find((c) => c.id === id);
  const getBooking = (id) => bookings.find((b) => b.id === id);
  const getBookingsForCustomer = (customerId) => bookings.filter((b) => b.customer_id === customerId);
  const getBookingsForPhotographer = (photographerId) =>
    bookings.filter((b) => b.photographer_id === photographerId);
  const getPhasesForBooking = (bookingId) =>
    phases.filter((p) => p.booking_id === bookingId).sort((a, b) => a.phase_number - b.phase_number);

  // Check if a phase has passed its payment due date without payment or proof
  const isPhaseOverdue = (phase) => {
    if (!phase || !phase.due_date) return false;
    const today = new Date().toISOString().slice(0, 10);
    return phase.due_date < today && phase.status !== 'approved' && phase.status !== 'submitted';
  };

  const hasOverduePhase = (bookingId) => {
    const bookingPhases = getPhasesForBooking(bookingId);
    return bookingPhases.some((p) => isPhaseOverdue(p));
  };

  const getOverduePhasesForBooking = (bookingId) => {
    const bookingPhases = getPhasesForBooking(bookingId);
    return bookingPhases.filter((p) => isPhaseOverdue(p));
  };

  const approvePhase = (phaseId) => {
    const today = new Date().toISOString().slice(0, 10);
    setPhases((prev) =>
      prev.map((p) => (p.id === phaseId ? { ...p, status: 'approved', paid_date: today } : p))
    );
    apiRequest(`/api/phases/${phaseId}/approve`, { method: 'POST' }).catch(() => {});
  };

  const rejectPhase = (phaseId, reason) => {
    setPhases((prev) =>
      prev.map((p) => (p.id === phaseId ? { ...p, status: 'rejected', reject_reason: reason } : p))
    );
    apiRequest(`/api/phases/${phaseId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }).catch(() => {});
  };

  const updatePhase = (phaseId, updates) => {
    const now = new Date().toISOString();
    setPhases((prev) =>
      prev.map((p) => {
        if (p.id !== phaseId) return p;
        return {
          ...p,
          ...updates,
          edit_history: [
            ...(p.edit_history || []),
            { timestamp: now, changes: Object.keys(updates).join(', ') },
          ],
        };
      })
    );
    apiRequest(`/api/phases/${phaseId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }).catch(() => {});
  };

  const addPhase = (bookingId, phaseData) => {
    const existing = phases.filter((p) => p.booking_id === bookingId);
    const newPhase = {
      id: 'pp_' + Date.now(),
      booking_id: bookingId,
      phase_number: existing.length + 1,
      name: phaseData.name || `Phase ${existing.length + 1}`,
      amount: Number(phaseData.amount) || 0,
      due_date: phaseData.due_date || new Date().toISOString().slice(0, 10),
      paid_date: null,
      status: 'pending',
      proof_screenshot_url: null,
      edit_history: [{ timestamp: new Date().toISOString(), changes: 'Created new milestone phase' }],
    };
    setPhases((prev) => [...prev, newPhase]);
    apiRequest(`/api/bookings/${bookingId}/phases`, {
      method: 'POST',
      body: JSON.stringify(phaseData),
    }).catch(() => {});
    return newPhase;
  };

  const deletePhase = (phaseId) => {
    const target = phases.find((p) => p.id === phaseId);
    if (!target) return;
    const bookingId = target.booking_id;
    setPhases((prev) => {
      const filtered = prev.filter((p) => p.id !== phaseId);
      let count = 1;
      return filtered.map((p) => {
        if (p.booking_id === bookingId) {
          return { ...p, phase_number: count++ };
        }
        return p;
      });
    });
    apiRequest(`/api/phases/${phaseId}`, { method: 'DELETE' }).catch(() => {});
  };

  const setBookingPhases = (bookingId, newPhasesList) => {
    const formatted = newPhasesList.map((p, idx) => ({
      ...p,
      booking_id: bookingId,
      phase_number: idx + 1,
      id: p.id || 'pp_' + Date.now() + '_' + idx,
      status: p.status || 'pending',
      edit_history:
        p.edit_history || [{ timestamp: new Date().toISOString(), changes: 'Customized schedule' }],
    }));

    setPhases((prev) => {
      const others = prev.filter((p) => p.booking_id !== bookingId);
      return [...others, ...formatted];
    });

    apiRequest(`/api/bookings/${bookingId}/phases`, {
      method: 'PUT',
      body: JSON.stringify({ phases: formatted }),
    }).catch(() => {});
  };

  const submitPaymentProof = (phaseId, screenshotUrl) => {
    const url =
      screenshotUrl || 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=400';
    const today = new Date().toISOString().slice(0, 10);
    setPhases((prev) =>
      prev.map((p) =>
        p.id === phaseId
          ? { ...p, status: 'submitted', proof_screenshot_url: url, paid_date: today }
          : p
      )
    );
    apiRequest(`/api/phases/${phaseId}/submit-proof`, {
      method: 'POST',
      body: JSON.stringify({ proof_screenshot_url: url }),
    }).catch(() => {});
  };

  const addBooking = (booking, newPhases) => {
    setBookings((prev) => [booking, ...prev]);
    setPhases((prev) => [...prev, ...newPhases]);
    apiRequest('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({ booking, phases: newPhases }),
    }).catch(() => {});
  };

  const approveBooking = (bookingId) => {
    const today = new Date().toISOString().slice(0, 10);
    setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, status: 'active' } : b)));
    setPhases((prev) => {
      const targetPhases = prev.filter((p) => p.booking_id === bookingId);
      let updated = prev.map((p) => {
        if (p.booking_id === bookingId && p.phase_number === 1) {
          return { ...p, status: 'approved', paid_date: today };
        }
        return p;
      });

      const currentBooking = bookings.find((b) => b.id === bookingId);
      if (currentBooking && targetPhases.length === 1) {
        const remaining = Math.max(0, currentBooking.deal_price - (targetPhases[0]?.amount || 5000));
        const p2Amount = Math.round(remaining * 0.6);
        const p3Amount = remaining - p2Amount;
        const now = Date.now();
        const p2Date = new Date(now + 20 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const p3Date = new Date(now + 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

        updated = [
          ...updated,
          {
            id: 'pp_' + now + '_2',
            booking_id: bookingId,
            phase_number: 2,
            name: 'Pre-Event Shoot Payment',
            amount: p2Amount,
            due_date: p2Date,
            paid_date: null,
            status: 'pending',
            proof_screenshot_url: null,
            edit_history: [],
          },
          {
            id: 'pp_' + now + '_3',
            booking_id: bookingId,
            phase_number: 3,
            name: 'Final Delivery & Album Release',
            amount: p3Amount,
            due_date: p3Date,
            paid_date: null,
            status: 'pending',
            proof_screenshot_url: null,
            edit_history: [],
          },
        ];
      }
      return updated;
    });

    apiRequest(`/api/bookings/${bookingId}/approve`, { method: 'POST' }).catch(() => {});
  };

  const rejectBooking = (bookingId, reason) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'rejected', reject_reason: reason } : b))
    );
    apiRequest(`/api/bookings/${bookingId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }).catch(() => {});
  };

  const cancelBooking = (bookingId) => {
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id !== bookingId) return b;
        const totalPaid = phases
          .filter((p) => p.booking_id === bookingId && p.status === 'approved')
          .reduce((sum, p) => sum + p.amount, 0);
        const refund = Math.max(0, totalPaid - b.booking_fee);
        return { ...b, status: 'cancelled', cancellation_status: 'cancelled', refund_amount: refund };
      })
    );
    apiRequest(`/api/bookings/${bookingId}/cancel`, { method: 'POST' }).catch(() => {});
  };

  const incrementPhotosUploaded = (bookingId, increment = 150) => {
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? { ...b, total_photos_uploaded: (b.total_photos_uploaded || 0) + increment }
          : b
      )
    );
    apiRequest(`/api/bookings/${bookingId}/photos`, {
      method: 'POST',
      body: JSON.stringify({ increment }),
    }).catch(() => {});
  };

  const formatINR = (amount) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        supabaseUser,
        isSupabaseConfigured,
        backendConnected,
        login,
        logout,
        signInWithGoogle,
        signInCustomer,
        sendEmailVerificationOtp,
        registerCustomer,
        signInPhotographer,
        registerPhotographer,
        updateCustomerProfile,
        uploadScreenshot,
        submitSupportTicket,
        incrementPhotosUploaded,
        photographers,
        customers,
        bookings,
        phases,
        getPhotographer,
        getCustomer,
        getBooking,
        getBookingsForCustomer,
        getBookingsForPhotographer,
        getPhasesForBooking,
        isPhaseOverdue,
        hasOverduePhase,
        getOverduePhasesForBooking,
        addPhase,
        deletePhase,
        setBookingPhases,
        approvePhase,
        rejectPhase,
        updatePhase,
        submitPaymentProof,
        addBooking,
        approveBooking,
        rejectBooking,
        cancelBooking,
        formatINR,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
