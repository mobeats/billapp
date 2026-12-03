import React, { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { FileText, Users, Briefcase, LayoutDashboard, Plus, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/lib/LanguageContext';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import Logo from '@/components/Logo';

export default function Layout() {
  const { t } = useLanguage();
  const tr = t();
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
  { label: tr.nav.dashboard, path: '/dashboard', icon: LayoutDashboard },
  { label: tr.nav.invoices, path: '/invoices', icon: FileText },
  { label: tr.nav.clients, path: '/clients', icon: Users },
  { label: tr.nav.businessProfile, path: '/business-profile', icon: Briefcase }];


  const isActive = (path) => path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const NavContent = () =>
  <div className="flex flex-col h-full">
      <div className="px-6 py-6">
        <Logo to="/dashboard" />
      </div>
      <nav className="flex-1 px-3 space-y-1">
        {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.path}
            to={item.path}
            onClick={() => setOpen(false)}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
              isActive(item.path) ?
              'bg-primary text-primary-foreground' :
              'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}>
            
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>);

      })}
      </nav>
      <div className="p-3 space-y-1">
        <Link
        to="/invoices/new"
        onClick={() => setOpen(false)}
        className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium bg-accent text-accent-foreground hover:bg-primary hover:text-primary-foreground transition-colors">
        
          <Plus className="w-4 h-4" />
          {tr.nav.newInvoice}
        </Link>
        <LanguageSwitcher />
        <button
        onClick={handleLogout}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors">
        
          <LogOut className="w-4 h-4" />
          {tr.nav.signOut}
        </button>
      </div>
    </div>;


  return (
    <div className="min-h-screen bg-muted/30 flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r bg-card">
        <NavContent />
      </aside>

      {/* Mobile header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-4 py-3 border-b bg-card">
        <Logo size="sm" to="/dashboard" />
        <button onClick={() => setOpen(true)} className="p-2 rounded-lg hover:bg-accent">
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile drawer */}
      {open &&
      <div className="md:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-64 bg-card border-r">
            <button onClick={() => setOpen(false)} className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-accent">
              <X className="w-5 h-5" />
            </button>
            <NavContent />
          </aside>
        </div>
      }

      <main className="flex-1 min-w-0 pt-14 md:pt-0">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-10">
          <Outlet />
        </div>
      </main>
    </div>);

}
