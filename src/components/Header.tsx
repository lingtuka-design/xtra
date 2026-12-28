import React, { useState, useEffect } from 'react';
import { Zap, RefreshCw, Radio, Download, LogOut, User, TrendingUp, Trophy, Sun, Moon } from 'lucide-react';

interface HeaderProps {
  onRefresh: () => void;
  isRefreshing: boolean;
  totalPosts: number;
  currentUser?: { username: string } | null;
  onLogout?: () => void;
  onOpenAnalytics?: () => void;
  onOpenFantasy?: () => void;
  isFantasyActive?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onRefresh,
  isRefreshing,
  totalPosts,
  currentUser,
  onLogout,
  onOpenAnalytics,
  onOpenFantasy,
  isFantasyActive,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return document.documentElement.classList.contains('dark');
    } catch {
      return false;
    }
  });

  const toggleDarkMode = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.classList.add('dark');
      try { localStorage.setItem('xtra_theme', 'dark'); } catch {}
    } else {
      document.documentElement.classList.remove('dark');
      try { localStorage.setItem('xtra_theme', 'light'); } catch {}
    }
  };

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      alert("App anga dah turin: Browser menu-ah kal la, 'Install app' emaw 'Add to Home screen' tih thlang rawh le!");
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[#FBF9F5]/90 backdrop-blur-md border-b border-stone-200/90 shadow-xs">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo & Title */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-stone-950 font-black shadow-xs">
            <Zap className="w-5 h-5 fill-stone-950 stroke-stone-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xl tracking-tight text-stone-900">Xtra</span>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-stone-200/80 text-stone-700 px-1.5 py-0.5 rounded border border-stone-300">
                FB & WA Studio
              </span>
            </div>
            <p className="text-[11px] text-stone-500 font-medium hidden sm:block">
              Football Graphics & Social Publisher for Facebook & WhatsApp
            </p>
          </div>
        </div>

        {/* Status & Refresh Button */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Fantasy League Prototype Menu (right before Page Analytics) */}
          {onOpenFantasy && (
            <button
              onClick={onOpenFantasy}
              className={`flex items-center gap-1.5 font-bold text-xs px-3 py-1.5 rounded-full shadow-2xs hover:shadow-xs transition-all cursor-pointer border ${
                isFantasyActive
                  ? 'bg-[#06398A] text-white border-[#06398A]'
                  : 'bg-blue-50 hover:bg-blue-100 border-blue-200 text-[#06398A]'
              }`}
              title="Inkhel Xtra Fantasy League (Prototype)"
            >
              <Trophy className={`w-3.5 h-3.5 ${isFantasyActive ? 'text-amber-300' : 'text-[#06398A]'}`} />
              <span>Fantasy</span>
            </button>
          )}

          {/* Menu button right before Auto Drip */}
          {onOpenAnalytics && (
            <button
              onClick={onOpenAnalytics}
              className="flex items-center gap-1.5 bg-gradient-to-r from-amber-500/15 to-amber-500/5 hover:from-amber-500/25 hover:to-amber-500/10 border border-amber-300 text-stone-900 font-bold text-xs px-3 py-1.5 rounded-full shadow-2xs hover:shadow-xs transition-all cursor-pointer"
              title="Peak Hours (Mipui luh tam hun) leh Top Performing Posts ranking enna"
            >
              <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
              <span>Page Analytics</span>
            </button>
          )}

          <div className="hidden md:flex items-center gap-2 text-xs text-stone-600 bg-white border border-stone-200 px-3 py-1.5 rounded-full shadow-xs">
            <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
            <span>Auto Drip Active</span>
            <span className="text-stone-300">•</span>
            <span className="text-stone-900 font-bold">{totalPosts} Posts</span>
          </div>

          {deferredPrompt && (
            <button
              onClick={handleInstallClick}
              className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs sm:text-sm px-3.5 py-1.5 rounded-full shadow-xs hover:shadow transition-all"
              title="Install Xtra on your device as an App"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          )}

          <button
            onClick={toggleDarkMode}
            className="flex items-center justify-center w-8 h-8 rounded-full bg-stone-200/70 hover:bg-stone-300/70 border border-stone-300/80 text-stone-700 transition-all cursor-pointer"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-stone-700" />}
          </button>

          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 bg-stone-900 hover:bg-stone-800 text-stone-50 font-semibold text-xs sm:text-sm px-3.5 py-1.5 rounded-full shadow-xs hover:shadow transition-all disabled:opacity-50"
            title="Refresh posts status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          {currentUser && onLogout && (
            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 bg-stone-200/70 hover:bg-rose-100 text-stone-700 hover:text-rose-700 border border-stone-300/80 font-medium text-xs px-2.5 sm:px-3 py-1.5 rounded-full transition-all cursor-pointer"
              title={`Logged in as ${currentUser.username} - Hmet la chhuak rawh`}
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline font-semibold">{currentUser.username}</span>
              <LogOut className="w-3.5 h-3.5 ml-0.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
