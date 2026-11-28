import React, { useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types/api';
import { formatRole, getInitials } from '../../utils/format';
import { RippleLogo } from '../ui/RippleLogo';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from '../ui/ThemeToggle';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  end?: boolean;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  manager: [
    { label: 'Dashboard', to: '/manager', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { label: 'Projects', to: '/manager/projects', icon: <FolderKanban className="h-4 w-4" /> },
    { label: 'Work Assignments', to: '/manager/work', icon: <Briefcase className="h-4 w-4" /> },
    { label: 'Decisions & Impact', to: '/manager/decisions', icon: <GitBranch className="h-4 w-4" /> },
    { label: 'Meetings', to: '/manager/meetings', icon: <Calendar className="h-4 w-4" /> },
    { label: 'Departments & Teams', to: '/manager/organization', icon: <Building2 className="h-4 w-4" /> },
    { label: 'Users & Roles', to: '/manager/users', icon: <Users className="h-4 w-4" /> },
    { label: 'Reports', to: '/manager/reports', icon: <BarChart3 className="h-4 w-4" /> },
    { label: 'Audit Trail', to: '/manager/audit', icon: <ShieldCheck className="h-4 w-4" /> },
  ],
  team_leader: [
    { label: 'Dashboard', to: '/leader', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { label: 'Assigned Work', to: '/leader/work', icon: <Briefcase className="h-4 w-4" /> },
    { label: 'Tasks & Deliverables', to: '/leader/tasks', icon: <ClipboardList className="h-4 w-4" /> },
    { label: 'Decisions & Impact', to: '/leader/decisions', icon: <GitBranch className="h-4 w-4" /> },
    { label: 'Meetings', to: '/leader/meetings', icon: <Calendar className="h-4 w-4" /> },
    { label: 'My Teams', to: '/leader/teams', icon: <Users className="h-4 w-4" /> },
  ],
  employee: [
    { label: 'Dashboard', to: '/employee', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
    { label: 'My Tasks', to: '/employee/tasks', icon: <ClipboardList className="h-4 w-4" /> },
    { label: 'Decisions & Impact', to: '/employee/decisions', icon: <Activity className="h-4 w-4" /> },
    { label: 'Meetings', to: '/employee/meetings', icon: <Calendar className="h-4 w-4" /> },
    { label: 'Projects', to: '/employee/projects', icon: <FolderKanban className="h-4 w-4" /> },
  ],
};

export function AppLayout({
  title,
  subtitle,
  breadcrumbs,
  searchQuery,
  onSearchChange,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; to?: string }>;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState('');

  const navItems = useMemo(() => (user ? NAV_BY_ROLE[user.role] : []), [user]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleSearchInput = (value: string) => {
    if (onSearchChange) {
      onSearchChange(value);
    } else {
      setLocalSearch(value);
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !onSearchChange && localSearch.trim() && user) {
      const q = localSearch.trim().toLowerCase();
      const match = navItems.find((item) => item.label.toLowerCase().includes(q));
      if (match) navigate(match.to);
    }
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-white dark:bg-[#131B2E] border-r border-[#E5E7EB] dark:border-[#1E293B]">
      <div className="flex h-16 items-center justify-between px-4 border-b border-[#E5E7EB] dark:border-[#1E293B]">
        <Link to={user ? NAV_BY_ROLE[user.role][0].to : '/'} onClick={() => setMobileOpen(false)}>
          <RippleLogo collapsed={!isMobile && collapsed} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-[#6B7280] dark:text-[#E2E8F0] hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] dark:text-[#E2E8F0] transition hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#111827] dark:hover:text-white"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        {(!collapsed || isMobile) && user && (
          <div className="mb-3 px-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#172554]/5 dark:bg-blue-900/40 px-2.5 py-1 text-[11px] font-semibold text-[#172554] dark:text-blue-200 border border-transparent dark:border-blue-700/30">
              <span className="h-1.5 w-1.5 rounded-full bg-[#84CC16]" />
              {formatRole(user.role)} Workspace
            </span>
          </div>
        )}

        <nav className="space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#172554] dark:bg-blue-600 text-white shadow-sm'
                    : 'text-[#6B7280] dark:text-[#E2E8F0] hover:bg-slate-100/80 dark:hover:bg-slate-800/80 hover:text-[#111827] dark:hover:text-white'
                } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
              }
            >
              <span className="shrink-0">{item.icon}</span>
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-[#E5E7EB] dark:border-[#1E293B] p-3 space-y-2">
        {user && (
          <Link
            to="/profile"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-2.5 rounded-xl p-2 transition hover:bg-slate-100 dark:hover:bg-slate-800 ${
              location.pathname === '/profile' ? 'bg-slate-100 dark:bg-slate-800' : ''
            } ${collapsed && !isMobile ? 'justify-center' : ''}`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2563EB]/10 dark:bg-blue-500/20 text-xs font-bold text-[#2563EB] dark:text-blue-300">
              {getInitials(user.full_name)}
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#111827] dark:text-white">{user.full_name}</p>
                <p className="truncate text-[11px] text-[#6B7280] dark:text-[#CBD5E1]">{user.email}</p>
              </div>
            )}
          </Link>
        )}
        <button
          type="button"
          onClick={handleLogout}
          title="Sign out"
          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#6B7280] dark:text-[#CBD5E1] transition hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-[#DC2626] dark:hover:text-red-400 ${
            collapsed && !isMobile ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] dark:bg-[#0B0F19] text-[#111827] dark:text-white">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">{sidebarContent(true)}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131B2E] px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] text-[#6B7280] dark:text-slate-200 lg:hidden hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              {breadcrumbs && breadcrumbs.length > 0 && (
                <nav className="flex items-center gap-1.5 text-[11px] text-[#6B7280] dark:text-slate-300">
                  {breadcrumbs.map((b, i) => (
                    <React.Fragment key={i}>
                      {i > 0 && <span>/</span>}
                      {b.to ? (
                        <Link to={b.to} className="hover:text-[#172554] dark:hover:text-white">
                          {b.label}
                        </Link>
                      ) : (
                        <span className="font-medium text-[#111827] dark:text-white">{b.label}</span>
                      )}
                    </React.Fragment>
                  ))}
                </nav>
              )}
              <h1 className="truncate text-base sm:text-lg font-bold tracking-tight text-[#111827] dark:text-white">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="relative hidden md:block w-56 lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280] dark:text-slate-400" />
              <input
                type="text"
                value={onSearchChange ? (searchQuery ?? '') : localSearch}
                onChange={(e) => handleSearchInput(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={onSearchChange ? 'Filter current view...' : 'Jump to section (Press Enter)...'}
                className="h-9 w-full rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-[#F7F8FA] dark:bg-[#0B1120] pl-9 pr-3 text-xs text-[#111827] dark:text-white placeholder-[#6B7280] dark:placeholder-slate-400 transition focus:border-[#2563EB] focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none"
              />
            </div>

            <ThemeToggle />

            <NotificationBell />

            {user && (
              <Link
                to="/profile"
                className="hidden sm:flex items-center gap-2 rounded-xl border border-[#E5E7EB] dark:border-[#1E293B] bg-white dark:bg-[#131B2E] px-2.5 py-1.5 transition hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#172554] text-[10px] font-bold text-white">
                  {getInitials(user.full_name)}
                </div>
                <div className="text-left leading-tight">
                  <p className="text-xs font-semibold text-[#111827] dark:text-white max-w-[110px] truncate">
                    {user.full_name}
                  </p>
                  <p className="text-[10px] text-[#6B7280] dark:text-slate-300">{formatRole(user.role)}</p>
                </div>
              </Link>
            )}
          </div>
        </header>

        {/* Subheader bar for subtitle + page actions */}
        {(subtitle || actions) && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-6 pt-5">
            {subtitle ? <p className="text-sm text-[#6B7280] dark:text-[#E2E8F0] font-normal">{subtitle}</p> : <div />}
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
