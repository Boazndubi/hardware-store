import { useState, useEffect, useCallback } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { motion, MotionConfig } from 'motion/react';
import {
  LayoutDashboard, ShoppingCart, Package, Users, Truck,
  BarChart3, UserCog, LogOut, Menu, X, Hammer,
  PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

/* ---------- Navigation, grouped ---------- */

const GROUPS = [
  {
    label: 'Main',
    items: [
      { to: '/',          icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/pos',       icon: ShoppingCart,    label: 'Point of sale' },
      { to: '/products',  icon: Package,         label: 'Products' },
      { to: '/customers', icon: Users,           label: 'Customers' },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { to: '/suppliers', icon: Truck, label: 'Suppliers' },
      // Add Stock management here when that page exists:
      // { to: '/stock', icon: Boxes, label: 'Stock management' },
    ],
  },
  {
    label: 'Business',
    items: [
      { to: '/reports', icon: BarChart3, label: 'Reports', roles: ['OWNER', 'MANAGER', 'ACCOUNTANT'] },
      { to: '/users',   icon: UserCog,   label: 'Staff',   roles: ['OWNER'] },
    ],
  },
];

const ALL_ITEMS = GROUPS.flatMap(g => g.items);

const ICON = 18;        // every sidebar icon uses this size
const STROKE = 1.75;    // and this stroke width
const spring = { type: 'spring', stiffness: 420, damping: 36 };
const STORAGE_KEY = 'hw.sidebar';

/* ---------- Small helpers ---------- */

function useIsDesktop() {
  const query = '(min-width: 1024px)';
  const [match, setMatch] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = e => setMatch(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return match;
}

// A label that appears to the right of an icon, only while the sidebar is collapsed.
function Tip({ label, show, children }) {
  return (
    <div className="relative group">
      {children}
      {show && (
        <span
          role="tooltip"
          className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2
            whitespace-nowrap rounded-md bg-brand-charcoal px-2.5 py-1.5 text-xs font-medium text-white
            shadow-lg ring-1 ring-white/10 opacity-0 transition-opacity duration-150
            group-hover:opacity-100 group-hover:delay-100 group-focus-within:opacity-100"
        >
          {label}
        </span>
      )}
    </div>
  );
}

function Logo({ compact }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <span
        className="relative grid h-8 w-8 flex-shrink-0 place-items-center rounded-[10px] text-white
          bg-gradient-to-b from-[#FB8A3C] to-brand-orange-dark
          shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_1px_2px_rgba(0,0,0,0.4)]"
      >
        <Hammer size={ICON} strokeWidth={2} />
      </span>
      {!compact && (
        <span className="font-display text-[22px] leading-none tracking-wide text-white">
          <span className="font-semibold">Hardware</span>
          <span className="font-bold text-brand-orange">OS</span>
        </span>
      )}
    </div>
  );
}

function GroupLabel({ children, compact, first }) {
  if (compact) {
    return <div className={`mx-3 h-px bg-white/10 ${first ? 'hidden' : 'my-3'}`} aria-hidden="true" />;
  }
  return (
    <p className={`px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500 ${first ? 'pt-1' : 'pt-5'}`}>
      {children}
    </p>
  );
}

/* ---------- Sidebar ---------- */

function Sidebar({ user, groups, compact, onToggle, onNavigate, onLogout, onClose }) {
  const subtitle = [user?.role?.toLowerCase(), user?.business?.name].filter(Boolean).join(' · ');

  const rowBase =
    'relative flex items-center rounded-lg h-10 text-sm font-medium transition-colors duration-150 ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/60';
  const rowLayout = compact ? 'justify-center' : 'gap-3 px-3';

  return (
    <>
      {/* Logo */}
      <div className={`h-12 flex-shrink-0 flex items-center border-b border-white/10 ${compact ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <Logo compact={compact} />
        {!compact && (
          <button
            onClick={onClose}
            className="lg:hidden text-gray-400 hover:text-white p-1 rounded transition-colors"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Navigation. Scrolls when expanded; stays visible when collapsed so tooltips are not clipped. */}
      <nav
        className={`flex-1 px-3 py-3 ${compact ? 'overflow-visible' : 'overflow-y-auto'}`}
        aria-label="Main"
      >
        {groups.map((group, gi) => (
          <div key={group.label}>
            <GroupLabel compact={compact} first={gi === 0}>{group.label}</GroupLabel>
            <div className="space-y-0.5">
              {group.items.map(({ to, icon: Icon, label }) => (
                <Tip key={to} label={label} show={compact}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    onClick={onNavigate}
                    aria-label={label}
                    className={({ isActive }) =>
                      `${rowBase} ${rowLayout} ${
                        isActive ? 'text-white' : 'text-gray-400 hover:text-white hover:bg-white/[0.06]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <>
                            <motion.span layoutId="nav-pill" transition={spring}
                              className="absolute inset-0 rounded-lg bg-white/[0.08]" />
                            <motion.span layoutId="nav-bar" transition={spring}
                              className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full bg-brand-orange/80" />
                          </>
                        )}
                        <Icon
                          size={ICON}
                          strokeWidth={STROKE}
                          className={`relative flex-shrink-0 transition-colors duration-150 ${
                            isActive ? 'text-brand-orange' : 'text-gray-500 group-hover:text-gray-300'
                          }`}
                        />
                        {!compact && <span className="relative truncate">{label}</span>}
                      </>
                    )}
                  </NavLink>
                </Tip>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Collapse toggle (desktop only) */}
      <div className="hidden lg:block px-3 pb-2">
        <Tip label="Expand sidebar (Ctrl+B)" show={compact}>
          <button
            onClick={onToggle}
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`${rowBase} ${rowLayout} w-full text-gray-500 hover:text-white hover:bg-white/[0.06]`}
          >
            {compact
              ? <PanelLeftOpen size={ICON} strokeWidth={STROKE} />
              : <><PanelLeftClose size={ICON} strokeWidth={STROKE} /><span>Collapse</span></>}
          </button>
        </Tip>
      </div>

      {/* Profile */}
      <div className="border-t border-white/10 p-3">
        {compact ? (
          <div className="flex flex-col items-center gap-1">
            <Tip label={`${user?.name || ''}${subtitle ? ' · ' + subtitle : ''}`} show>
              <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-orange text-sm font-bold text-white ring-2 ring-white/10">
                {user?.name?.[0]?.toUpperCase()}
              </div>
            </Tip>
            <Tip label="Log out" show>
              <button
                onClick={onLogout}
                aria-label="Log out"
                className="grid h-9 w-9 place-items-center rounded-lg text-gray-500 transition-colors duration-150 hover:bg-red-500/20 hover:text-white"
              >
                <LogOut size={ICON} strokeWidth={STROKE} />
              </button>
            </Tip>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-lg bg-white/[0.05] p-2">
            <div className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-full bg-brand-orange text-sm font-bold text-white ring-2 ring-white/10">
              {user?.name?.[0]?.toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium leading-tight text-white">{user?.name}</p>
              <p className="truncate text-xs capitalize leading-tight text-gray-400">{subtitle}</p>
            </div>
            <button
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
              className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-md text-gray-500 transition-colors duration-150 hover:bg-red-500/20 hover:text-white"
            >
              <LogOut size={ICON} strokeWidth={STROKE} />
            </button>
          </div>
        )}
      </div>

      <div className="hazard h-1.5 flex-shrink-0" aria-hidden="true" />
    </>
  );
}

/* ---------- Layout ---------- */

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isDesktop = useIsDesktop();
  const [menuOpen, setMenuOpen] = useState(false); // phone/tablet drawer
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) === 'collapsed'; } catch { return false; }
  });

  // Collapsing only applies on large screens; the phone drawer is always full width.
  const compact = collapsed && isDesktop;

  const toggle = useCallback(() => {
    setCollapsed(c => {
      const next = !c;
      try { localStorage.setItem(STORAGE_KEY, next ? 'collapsed' : 'open'); } catch { /* ignore */ }
      return next;
    });
  }, []);

  // Ctrl+B (or Cmd+B) toggles the sidebar
  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle]);

  const groups = GROUPS
    .map(g => ({ ...g, items: g.items.filter(i => !i.roles || i.roles.includes(user?.role)) }))
    .filter(g => g.items.length > 0);

  const current = ALL_ITEMS.find(item => (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)));

  const handleLogout = () => {
    logout();
    toast.success('Logged out');
    navigate('/login');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen overflow-hidden bg-blueprint">

        {/* Sidebar: always visible on large screens, a drawer on small ones */}
        <aside
          className={`steel fixed inset-y-0 left-0 z-40 flex flex-col
            transition-[width,transform] duration-200 ease-out motion-reduce:transition-none
            lg:static lg:translate-x-0 ${compact ? 'w-[68px]' : 'w-60'}
            ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <Sidebar
            user={user}
            groups={groups}
            compact={compact}
            onToggle={toggle}
            onNavigate={() => setMenuOpen(false)}
            onLogout={handleLogout}
            onClose={() => setMenuOpen(false)}
          />
        </aside>

        {menuOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 lg:hidden"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
        )}

        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          <header className="h-12 flex-shrink-0 bg-white border-b border-brand-gray-mid px-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMenuOpen(true)}
                className="lg:hidden -ml-1.5 p-1.5 rounded-lg text-brand-charcoal hover:bg-gray-100"
                aria-label="Open menu"
              >
                <Menu size={20} />
              </button>
              <h2 className="font-display text-xl font-semibold tracking-wide">
                {current?.label || 'HardwareOS'}
              </h2>
            </div>

            <p className="hidden sm:block text-sm text-brand-gray">
              {new Date().toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </header>

          <main className="flex-1 overflow-y-auto">
            <motion.div
              key={pathname}
              className="p-4 lg:p-6"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: 'easeOut' }}
            >
              <Outlet />
            </motion.div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}