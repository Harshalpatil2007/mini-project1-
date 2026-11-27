import { useState } from 'react';
import { apiRequest, setAuthToken } from './frontend/api/client';
import { AdminDashboard } from './frontend/components/AdminDashboard';
import { AuthModal, type AuthMode } from './frontend/components/AuthModal';
import { LandingPage } from './frontend/components/LandingPage';
import { Navbar } from './frontend/components/Navbar';
import { UserDashboard } from './frontend/components/UserDashboard';
import type { User } from './frontend/types';

type ActiveView = 'home' | 'workspace';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<ActiveView>('home');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');

  function handleOpenAuth(mode: AuthMode) {
    setAuthMode(mode);
    setAuthModalOpen(true);
  }

  function handleAuthSuccess(token: string, loggedInUser: User) {
    setAuthToken(token);
    setUser(loggedInUser);
    setAuthModalOpen(false);
    setView('workspace');
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session state regardless
    } finally {
      setAuthToken(null);
      setUser(null);
      setView('home');
    }
  }

  if (view === 'workspace' && user) {
    if (user.role === 'admin') {
      return (
        <AdminDashboard
          user={user}
          onBackToHome={() => setView('home')}
          onLogout={handleLogout}
        />
      );
    }

    return (
      <UserDashboard
        user={user}
        onBackToHome={() => setView('home')}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <>
      <Navbar
        user={user}
        onOpenAuth={handleOpenAuth}
        onNavigateWorkspace={() => setView('workspace')}
      />
      <LandingPage
        user={user}
        onOpenAuth={handleOpenAuth}
        onNavigateWorkspace={() => setView('workspace')}
      />
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </>
  );
}
