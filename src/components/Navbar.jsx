import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';

function NavSquare({ active, isLight }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block w-[7px] h-[7px] shrink-0 border transition-colors duration-150 ${
        isLight
          ? active
            ? 'border-stone-900 bg-stone-900'
            : 'border-stone-900 bg-transparent group-hover:bg-stone-900'
          : active
            ? 'border-white bg-white'
            : 'border-white bg-transparent group-hover:bg-white'
      }`}
    />
  );
}

function NavItem({ to, label, active, isLight, onClick, className = '' }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`group inline-flex items-center gap-2 whitespace-nowrap text-[13px] uppercase tracking-[0.08em] leading-none transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 ${
        isLight
          ? 'text-stone-900 focus-visible:outline-stone-900'
          : 'text-white focus-visible:outline-white'
      } ${className}`}
    >
      <NavSquare active={active} isLight={isLight} />
      <span>{label}</span>
    </Link>
  );
}

export default function Navbar() {
  const { currentUser, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const navRef = useRef(null);
  const dropdownRef = useRef(null);
  const exploreButtonRef = useRef(null);

  const routeKey = `${location.pathname}${location.search}`;
  const [menuRouteKey, setMenuRouteKey] = useState(null);
  const exploreOpen = menuRouteKey === routeKey;

  const [hasDarkHero, setHasDarkHero] = useState(location.pathname === '/');
  const [isLightSurface, setIsLightSurface] = useState(location.pathname !== '/');

  useEffect(() => {
    const updateSurfaceTheme = () => {
      const hero = document.querySelector('[data-nav-theme="dark"]');
      if (!hero) {
        setHasDarkHero(false);
        setIsLightSurface(true);
        return;
      }
      setHasDarkHero(true);
      const navHeight = navRef.current?.offsetHeight || 64;
      const rect = hero.getBoundingClientRect();
      // Stay transparent while the dark hero sits behind the navbar;
      // switch to blurred off-white as soon as light sections meet the navbar edge.
      setIsLightSurface(rect.bottom <= navHeight + 2);
    };

    const raf = requestAnimationFrame(updateSurfaceTheme);
    window.addEventListener('scroll', updateSurfaceTheme, { passive: true });
    window.addEventListener('resize', updateSurfaceTheme);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', updateSurfaceTheme);
      window.removeEventListener('resize', updateSurfaceTheme);
    };
  }, [location.pathname]);

  // Close Explore dropdown on outside click or Escape key
  useEffect(() => {
    if (!exploreOpen) return;

    const handlePointerDown = (e) => {
      if (!dropdownRef.current?.contains(e.target)) {
        setMenuRouteKey(null);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuRouteKey(null);
        exploreButtonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exploreOpen]);

  const handleCloseExplore = () => {
    setMenuRouteKey(null);
  };

  const handleLogout = () => {
    logout();
    setMenuRouteKey(null);
    navigate('/');
  };

  const isSignInActive =
    location.pathname === '/login' && location.search !== '?tab=photographer';
  const isJoinStudioActive =
    location.pathname === '/login' && location.search === '?tab=photographer';
  const isBrowseActive = location.pathname === '/dashboard';
  const isPricingActive = location.pathname === '/pricing';
  const isSupportActive = location.pathname === '/support';
  const isMyBookingsActive =
    location.pathname.startsWith('/my-bookings') ||
    location.pathname.startsWith('/booking/');
  const isPhotographerDashActive = location.pathname.startsWith(
    '/photographer-dashboard'
  );
  const isProfileActive =
    currentUser?.type === 'customer'
      ? location.pathname === '/profile'
      : currentUser?.type === 'photographer'
        ? location.pathname === `/photographer/${currentUser.id}`
        : false;

  const rightLinks = currentUser
    ? [
        {
          to:
            currentUser.type === 'customer'
              ? '/profile'
              : `/photographer/${currentUser.id}`,
          label: 'My Profile',
          active: isProfileActive,
        },
      ]
    : [
        { to: '/login', label: 'Sign In', active: isSignInActive },
        {
          to: '/login?tab=photographer',
          label: 'Join as Studio',
          active: isJoinStudioActive,
        },
      ];

  const primaryExploreLinks =
    currentUser?.type === 'customer'
      ? [
          { to: '/dashboard', label: 'Browse Photographers', active: isBrowseActive },
          { to: '/my-bookings', label: 'My Bookings', active: isMyBookingsActive },
          { to: '/support', label: 'Help & FAQs', active: isSupportActive },
        ]
      : currentUser?.type === 'photographer'
        ? [
            {
              to: '/photographer-dashboard',
              label: 'Dashboard',
              active: isPhotographerDashActive,
            },
            { to: '/pricing', label: 'Pricing (₹999/yr)', active: isPricingActive },
            { to: '/support', label: 'Help & FAQs', active: isSupportActive },
          ]
        : [
            { to: '/dashboard', label: 'Browse Photographers', active: isBrowseActive },
            { to: '/pricing', label: 'Pricing (₹999/yr)', active: isPricingActive },
            { to: '/support', label: 'Help & FAQs', active: isSupportActive },
          ];

  const isExploreActive = primaryExploreLinks.some((item) => item.active);

  const dottedBorderClass = isLightSurface
    ? 'border-b border-dotted border-stone-900/35'
    : 'border-b border-dotted border-white/40';

  const dropdownBorderClass = isLightSurface
    ? 'border-dotted border-stone-900/35'
    : 'border-dotted border-white/40';

  const textColorClass = isLightSurface ? 'text-stone-900' : 'text-white';
  const focusClass = isLightSurface
    ? 'focus-visible:outline-stone-900'
    : 'focus-visible:outline-white';

  const navSurfaceClass = isLightSurface
    ? 'bg-[#fafaf9]/90 backdrop-blur-md'
    : 'bg-transparent';

  const dropdownSurfaceClass = isLightSurface
    ? 'bg-[#fafaf9]/95 backdrop-blur-md'
    : 'bg-[#0B0A09]/85 backdrop-blur-md';

  const dropdownItemClass = `group w-full px-5 py-3 flex items-center gap-2.5 whitespace-nowrap text-[13px] uppercase tracking-[0.08em] leading-none transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 ${
    isLightSurface
      ? 'text-stone-900 hover:bg-stone-900/5 focus-visible:outline-stone-900'
      : 'text-white hover:bg-white/10 focus-visible:outline-white'
  }`;

  return (
    <>
      <header
        ref={navRef}
        className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-200 ${navSurfaceClass}`}
      >
        <nav aria-label="Primary navigation">
          <div
            className={`relative h-16 px-8 flex items-center justify-between ${dottedBorderClass}`}
          >
            {/* Left: Explore dropdown trigger */}
            <div ref={dropdownRef} className="relative h-full flex items-center">
              <button
                ref={exploreButtonRef}
                type="button"
                onClick={() => setMenuRouteKey(exploreOpen ? null : routeKey)}
                aria-haspopup="menu"
                aria-expanded={exploreOpen}
                aria-controls="explore-dropdown-menu"
                className={`group inline-flex items-center gap-2 whitespace-nowrap text-[13px] uppercase tracking-[0.08em] leading-none cursor-pointer transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 ${textColorClass} ${focusClass}`}
              >
                <NavSquare
                  active={exploreOpen || isExploreActive}
                  isLight={isLightSurface}
                />
                <span>
                  {currentUser?.type === 'photographer' ? 'Studio Menu' : 'Explore'}
                </span>
                <span
                  aria-hidden="true"
                  className={`text-[9px] opacity-60 transition-transform duration-150 ${
                    exploreOpen ? 'rotate-180' : ''
                  }`}
                >
                  ▾
                </span>
              </button>

              {exploreOpen && (
                <div
                  id="explore-dropdown-menu"
                  role="menu"
                  aria-label="Explore options"
                  className={`absolute top-full left-0 min-w-[248px] z-50 border border-t-0 ${dropdownBorderClass} ${dropdownSurfaceClass}`}
                >
                  {primaryExploreLinks.map((item, idx) => (
                    <div
                      key={item.to}
                      className={
                        idx < primaryExploreLinks.length - 1
                          ? `border-b ${dropdownBorderClass}`
                          : ''
                      }
                    >
                      <Link
                        role="menuitem"
                        to={item.to}
                        onClick={handleCloseExplore}
                        aria-current={item.active ? 'page' : undefined}
                        className={dropdownItemClass}
                      >
                        <NavSquare active={item.active} isLight={isLightSurface} />
                        <span>{item.label}</span>
                      </Link>
                    </div>
                  ))}

                  {/* Mobile-only auth links moved inside Explore menu */}
                  <div className="md:hidden">
                    {rightLinks.map((item) => (
                      <div
                        key={item.to}
                        className={`border-t ${dropdownBorderClass}`}
                      >
                        <Link
                          role="menuitem"
                          to={item.to}
                          onClick={handleCloseExplore}
                          aria-current={item.active ? 'page' : undefined}
                          className={dropdownItemClass}
                        >
                          <NavSquare active={item.active} isLight={isLightSurface} />
                          <span>{item.label}</span>
                        </Link>
                      </div>
                    ))}

                    {currentUser && (
                      <div className={`border-t ${dropdownBorderClass}`}>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className={`${dropdownItemClass} cursor-pointer`}
                        >
                          <NavSquare active={false} isLight={isLightSurface} />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Centre: PAYSNAP wordmark */}
            <Link
              to="/"
              aria-current={location.pathname === '/' ? 'page' : undefined}
              className={`absolute left-1/2 -translate-x-1/2 text-[13px] font-semibold uppercase tracking-[0.22em] leading-none whitespace-nowrap transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 ${textColorClass} ${focusClass}`}
            >
              PAYSNAP
            </Link>

            {/* Right: Sign In / Join as Studio (desktop only; moved into Explore on mobile) */}
            <div className="hidden md:flex items-center gap-7">
              {rightLinks.map((item) => (
                <NavItem
                  key={item.to}
                  to={item.to}
                  label={item.label}
                  active={item.active}
                  isLight={isLightSurface}
                />
              ))}
              {currentUser && (
                <button
                  type="button"
                  onClick={handleLogout}
                  className={`group inline-flex items-center gap-2 whitespace-nowrap text-[13px] uppercase tracking-[0.08em] leading-none cursor-pointer transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 ${textColorClass} ${focusClass}`}
                >
                  <NavSquare active={false} isLight={isLightSurface} />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        </nav>
      </header>

      {/* Spacer for light pages without a full-bleed dark hero */}
      {!hasDarkHero && (
        <div aria-hidden="true" className="h-16 shrink-0" />
      )}
    </>
  );
}
