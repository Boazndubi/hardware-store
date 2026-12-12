import { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { motion, MotionConfig } from 'motion/react';
import {
  LayoutDashboard, ShoppingCart, Package, Users, Truck,
  BarChart3, UserCog, LogOut, Menu, X, Hammer,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const NAV = [
  { to: '/',          icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/pos',       icon: ShoppingCart,    label: 'Point of sale' },
  { to: '/products',  icon: Package,         label: 'Products' },
  { to: '/customers', icon: Users,           label: 'Customers' },
  { to: '/suppliers', icon: Truck,           label: 'Suppliers' },
  { to: '/reports',   icon: BarChart3,       label: 'Reports', roles: ['OWNER', 'MANAGER', 'ACCOUNTANT'] },
  { to: '/users',     icon: UserCog,         label: 'Staff',   roles: ['OWNER'] },
];

const spring = { type: 'spring', stiffness: 420, damping: 34 };

function Sidebar({ user, items, onNavigate, onLogout, onClose }) {
  return (
    <>
      <div className="h-12 px-4 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="grid place-items-center w-7 h-7 rounded-md bg-brand-orange text-white">
            <Hammer size={16} strokeWidth={2.5} />
          </span>
          <h1 className="font-display text-xl font-bold text-white tracking-wide leading-none">
            HARDWARE<span className="text-brand-orange">OS</span>
          </h1>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden text-gray-400 hover:text-white p-1 rounded"
          aria-label="Close menu"
        >
          <X size={20} />
        </button>
      </div>

      <p className="px-5 pt-4 pb-2 text-sm text-gray-400 truncate">
        {user?.business?.name || ''}
      </p>

      <nav className="flex-1 px-3 pb-4 space-y-0.5 overflow-y-auto" aria-label="Main">
        {items.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive ? 'text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <>
                    <motion.span layoutId="nav-pill" transition={spring}
                      className="absolute inset-0 rounded-lg bg-white/10" />
                    <motion.span layoutId="nav-bar" transition={spring}
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-brand-orange" />
                  </>
                )}
                <Icon
                  size={18}
                  className={`relative transition-transform group-hover:scale-110 ${isActive ? 'text-brand-orange' : 'text-gray-500 group-hover:text-gray-300'}`}
                />
                <span className="relative">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="px-3 py-3 border-t border-white/10">
        <div className="flex items-center gap-3 px-3 py-2">
          <div className="w-8 h-8 rounded-full bg-brand-orange flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-medium truncate">{user?.name}</p>
            <p className="text-gray-400 text-xs capitalize">{user?.role?.toLowerCase()}</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-400 hover:text-white hover:bg-red-500/20 transition-colors"
        >
          <LogOut size={18} /> Log out
        </button>
      </div>

      <div className="hazard h-1.5" aria-hidden="true" />
    </>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false); // phone/tablet drawer only

  const items = NAV.filter(item => !item.roles || item.roles.includes(user?.role));
  const current = NAV.find(item => (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)));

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
          className={`steel fixed inset-y-0 left-0 z-40 w-60 flex flex-col
            transition-transform duration-200 motion-reduce:transition-none
            lg:static lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <Sidebar
            user={user}
            items={items}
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
