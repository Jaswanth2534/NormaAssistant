import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { LogOut, Home, Settings as SettingsIcon } from 'lucide-react';
import Settings from './Settings';
import ThemeToggle from './ThemeToggle';

export default function Dashboard({ session }) {
  const navigate = useNavigate();
  const location = useLocation();

  // Determine active tab from current URL path
  const activeTab = location.pathname.includes('/settings') ? 'settings' : 'home';

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="dashboard-layout fade-in">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>Norma</h2>
          <ThemeToggle />
        </div>
        <nav className="sidebar-nav">
          <button 
            className={`nav-item ${activeTab === 'home' ? 'active' : ''}`} 
            onClick={() => navigate('/dashboard')}
          >
            <div className="icon-wrapper"><Home size={20} /></div>
            <span className="sidebar-text">Home</span>
          </button>
          <button 
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`} 
            onClick={() => navigate('/settings')}
          >
            <div className="icon-wrapper"><SettingsIcon size={20} /></div>
            <span className="sidebar-text">Settings</span>
          </button>
        </nav>
        
        <div className="sidebar-footer">
          <div className="user-info">
            <span className="user-email" title={session.user.email}>
              <span className="sidebar-text">{session.user.user_metadata?.full_name || session.user.email.split('@')[0]}</span>
            </span>
          </div>
          <button className="btn btn-secondary sign-out-btn" onClick={handleSignOut}>
            <div className="icon-wrapper"><LogOut size={20} /></div>
            <span className="sidebar-text">Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <div className="dashboard-header">
          <div>
            <h1>{activeTab === 'home' ? 'Dashboard' : 'Settings'}</h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              {activeTab === 'home'
                ? `Welcome back, ${session.user.user_metadata?.full_name || session.user.email.split('@')[0]}`
                : 'Manage your connected accounts'}
            </p>
          </div>
        </div>

        {activeTab === 'home' ? (
          <div className="home-content">
            <div className="integration-card" style={{ padding: '2rem', textAlign: 'center', background: 'transparent', border: '1px dashed var(--border-color)' }}>
               <h3 style={{ marginBottom: '1rem' }}>Welcome to Norma The Assistant</h3>
               <p style={{ color: 'var(--text-secondary)' }}>You can view your dashboard contents here. For connecting your accounts like Google or Microsoft Outlook, please navigate to the Settings tab.</p>
            </div>
          </div>
        ) : (
          <Settings session={session} />
        )}
      </main>
    </div>
  );
}
