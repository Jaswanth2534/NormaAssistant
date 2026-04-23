import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { LogOut, Home, Settings as SettingsIcon, Users, Clock, RefreshCcw, MessageCircle } from 'lucide-react';
import Settings from './Settings';
import Contacts from './Contacts';
import BioView from './BioView';
import Chatbot from './Chatbot';
import ThemeToggle from './ThemeToggle';
import NotificationsWidget from './NotificationsWidget';

import { useAuth } from '../hooks/useAuth';

export default function Dashboard({ session }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { identities, handleLinkIdentity, ...authMethods } = useAuth(session);

  // Determine active tab from current URL path
  const activeTab = location.pathname.includes('/settings') 
    ? 'settings' 
    : location.pathname.includes('/contacts') 
    ? 'contacts' 
    : location.pathname.includes('/chatbot')
    ? 'chatbot'
    : location.pathname.includes('/bio')
    ? 'bio'
    : 'home';

  const [recentInteractions, setRecentInteractions] = React.useState([]);
  const [inactivityAlerts, setInactivityAlerts] = React.useState([]);
  const [syncing, setSyncing] = React.useState(false);
  const [refreshTrigger, setRefreshTrigger] = React.useState(0);

  const triggerRefresh = () => setRefreshTrigger(prev => prev + 1);

  React.useEffect(() => {
    if (activeTab === 'home') {
      fetchDashboardStats();
      fetchHealthStats();
    }
  }, [activeTab, refreshTrigger]);

  const fetchDashboardStats = async () => {
    try {
      const response = await fetch(`/api/interactions/recent/${session.user.id}`);
      const data = await response.json();
      setRecentInteractions(data.recent || []);
    } catch (err) {
      console.error('Failed to fetch recent interactions:', err);
    }
  };

  const [contacts, setContacts] = React.useState([]);
  const [healthStats, setHealthStats] = React.useState([]);
  const [loadingContacts, setLoadingContacts] = React.useState(false);

  React.useEffect(() => {
    loadLocalContacts();
  }, [session.user.id]);

  const handleGlobalSync = async () => {
    try {
      setSyncing(true);
      // 1. Backend sync (Routes logic cleans up reminders and refreshes health)
      const res = await fetch('/api/reminders/sync', { 
        method: 'POST',
        headers: { 'x-user-id': session.user.id }
      });
      
      if (!res.ok) throw new Error('Sync failed');

      // 2. Refresh local counts/UI
      await loadLocalContacts();
      triggerRefresh();
      
      alert('Dashboard synced successfully!');
    } catch (error) {
      console.error('Global sync failed:', error);
      alert('Sync failed. Please check your connection.');
    } finally {
      setSyncing(false);
    }
  };

  const loadLocalContacts = async () => {
    setLoadingContacts(true);
    try {
      const response = await fetch(`/api/contacts/${session.user.id}`);
      const data = await response.json();
      setContacts(data.contacts || []);
    } catch (error) {
      console.error('Error loading contacts:', error);
    } finally {
      setLoadingContacts(false);
    }
  };

  const fetchHealthStats = async () => {
    try {
      const response = await fetch(`/api/interactions/health/${session.user.id}`);
      const data = await response.json();
      setHealthStats(data.health || []);
    } catch (err) {
      console.error('Failed to fetch health stats:', err);
    }
  };

  const staleContacts = healthStats.filter(s => s.status === 'stale');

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
            className={`nav-item ${activeTab === 'contacts' ? 'active' : ''}`}
            onClick={() => navigate('/contacts')}
          >
            <div className="icon-wrapper"><Users size={20} /></div>
            <span className="sidebar-text">Contacts</span>
          </button>
          <button 
            className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => navigate('/settings')}
          >
            <div className="icon-wrapper"><SettingsIcon size={20} /></div>
            <span className="sidebar-text">Settings</span>
          </button>
          <button
            className={`nav-item ${activeTab === 'chatbot' ? 'active' : ''}`}
            onClick={() => navigate('/chatbot')}
          >
            <div className="icon-wrapper"><MessageCircle size={20} /></div>
            <span className="sidebar-text">Chatbot</span>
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
        <div className="dashboard-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1>{activeTab === 'home' ? 'Dashboard' : activeTab === 'contacts' ? 'Contacts' : activeTab === 'chatbot' ? 'Chatbot' : activeTab === 'bio' ? 'Contact Bio' : 'Settings'}</h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              {activeTab === 'home'
                ? `Welcome back, ${session.user.user_metadata?.full_name || session.user.email.split('@')[0]}`
                : activeTab === 'contacts'
                ? 'Manage and view contacts from your linked accounts'
                : activeTab === 'chatbot'
                ? 'Ask questions in natural language across your interactions'
                : activeTab === 'bio'
                ? 'Timeline of interactions and relationship history'
                : 'Manage your connected accounts'}
            </p>
          </div>
          {activeTab === 'home' && (
            <button 
              className={`btn btn-primary sync-btn ${syncing ? 'syncing' : ''}`}
              onClick={handleGlobalSync} 
              disabled={syncing}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.6rem', 
                padding: '0.6rem 1.2rem',
                borderRadius: '50px',
                fontWeight: '600',
                boxShadow: '0 4px 15px rgba(13, 110, 253, 0.3)',
                transition: 'all 0.3s ease',
                letterSpacing: '0.3px',
                background: 'var(--accent-gradient)',
                border: 'none',
                color: 'white',
                width: 'fit-content',
                whiteSpace: 'nowrap'
              }}
              onMouseEnter={(e) => {
                 if(!syncing) {
                   e.currentTarget.style.transform = 'translateY(-2px)';
                   e.currentTarget.style.boxShadow = '0 6px 20px rgba(13, 110, 253, 0.4)';
                 }
              }}
              onMouseLeave={(e) => {
                 if(!syncing) {
                   e.currentTarget.style.transform = 'none';
                   e.currentTarget.style.boxShadow = '0 4px 15px rgba(13, 110, 253, 0.3)';
                 }
              }}
            >
              <RefreshCcw size={18} className={syncing ? 'spin' : ''} />
              {syncing ? 'Syncing...' : 'Sync Dashboard'}
            </button>
          )}
        </div>

        {activeTab === 'home' ? (
          <div className="home-content fade-in">
            {/* Hero Section */}
            <div className="dashboard-hero">
              <div className="hero-text">
                <h1>Insights & Overviews</h1>
                <p>Welcome back, {session.user.user_metadata?.full_name || session.user.email.split('@')[0]}. You have {contacts.length} {contacts.length === 1 ? 'contact' : 'contacts'} in your network, and {staleContacts.length} {staleContacts.length === 1 ? 'person' : 'people'} need a follow-up.</p>
              </div>
              <div className="hero-visual">
                <Users size={80} strokeWidth={1} />
              </div>
            </div>

            <div className="dashboard-stat-grid">
               <div className="stat-card">
                  <div className="stat-card-header">
                    <Clock size={20} className="text-accent" />
                    <h4>Recent Interactions</h4>
                  </div>
                  <div className="feed-list">
                    {recentInteractions.length > 0 ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {recentInteractions.map(ri => (
                           <div key={ri.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                               <strong style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>{ri.contact_name}</strong>
                               <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                  {new Date(ri.date).toLocaleDateString()}
                               </span>
                             </div>
                             <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }} title={ri.subject || ri.content}>
                               <span style={{ color: 'var(--accent-color)', fontWeight: 'bold' }}>{ri.type?.toUpperCase()}:</span> {ri.subject || (ri.content?.length > 50 ? ri.content.substring(0, 50) + '...' : ri.content)}
                             </span>
                           </div>
                        ))}
                      </div>
                    ) : (
                      <div className="empty-state">
                        <p>No recent activity detected.</p>
                        <button className="btn-link" onClick={() => navigate('/contacts')}>View Contacts</button>
                      </div>
                    )}
                  </div>
               </div>
               
               {/* Reminders Widget */}
               <NotificationsWidget session={session} refreshTrigger={refreshTrigger} />

               <div className="stat-card alert-card">
                  <div className="stat-card-header">
                    <Users size={20} className="text-warning" />
                    <h4>Relationship Health</h4>
                  </div>
                  <div className="feed-list">
                    {staleContacts.length > 0 ? (
                      staleContacts.map(sc => {
                        const contact = contacts.find(c => c.id === sc.contact_id);
                        return (
                          <div key={sc.contact_id} className="health-item stale" style={{ marginBottom: '1rem', borderLeft: '3px solid var(--warning-color)', paddingLeft: '1rem' }}>
                            <p style={{ margin: 0, fontWeight: 'bold', color: 'var(--text-primary)' }}>
                              {sc.contact_name} {contact?.email && <span style={{ fontWeight: 'normal', fontSize: '0.8rem', opacity: 0.7 }}>({contact.email})</span>}
                            </p>
                            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                              It's been <strong>{sc.days_since} days</strong> since you last interacted with {sc.contact_name}. Time to catch up!
                            </p>
                            <button 
                              className="btn-link" 
                              style={{ fontSize: '0.8rem', marginTop: '0.4rem', padding: 0 }}
                              onClick={() => navigate(`/dashboard/bio/${sc.contact_id}`)}
                            >
                              Reach out now
                            </button>
                          </div>
                        );
                      })
                    ) : (
                      <div className="health-item">
                        <div className="pulse-success"></div>
                        <p>{contacts.length === 0 ? 'Add contacts to start tracking health.' : 'Your connections are all up to date!'}</p>
                      </div>
                    )}
                  </div>
               </div>
            </div>

            <style>{`
              .dashboard-hero {
                background: linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, rgba(139, 92, 246, 0.05) 100%);
                border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 20px;
                padding: 3rem;
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 2.5rem;
                overflow: hidden;
                position: relative;
              }
              .hero-text h1 { font-size: 2.5rem; margin-bottom: 0.5rem; background: var(--accent-gradient); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
              .hero-text p { font-size: 1.1rem; color: var(--text-secondary); max-width: 500px; }
              .hero-visual { opacity: 0.1; transform: rotate(-15deg); }
              
              .dashboard-stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem; }
              .stat-card {
                background: var(--surface-color);
                border: 1px solid var(--border-color);
                border-radius: 16px;
                padding: 1.5rem;
                transition: transform 0.3s ease, box-shadow 0.3s ease;
              }
              .stat-card:hover { transform: translateY(-4px); box-shadow: var(--shadow-lg); }
              .stat-card-header { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1.5rem; }
              .stat-card-header h4 { font-size: 1rem; color: var(--text-primary); }
              
              .empty-state { text-align: center; padding: 2rem 0; color: var(--text-secondary); }
              .btn-link { background: none; border: none; color: var(--accent-color); text-decoration: underline; cursor: pointer; padding: 0.5rem; margin-top: 0.5rem; }
              
              .health-item { display: flex; align-items: center; gap: 1rem; color: var(--text-secondary); }
              .pulse-success { width: 10px; height: 10px; background: var(--success-color); border-radius: 50%; box-shadow: 0 0 0 rgba(16, 185, 129, 0.4); animation: pulse 2s infinite; }
              @keyframes pulse { 0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.4); } 70% { box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); } 100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); } }
            `}</style>
          </div>
        ) : activeTab === 'contacts' ? (
          <Contacts 
            session={session} 
            identities={identities} 
            handleLinkIdentity={handleLinkIdentity} 
            contacts={contacts}
            setContacts={setContacts}
            loading={loadingContacts}
            onRefresh={loadLocalContacts}
          />
        ) : activeTab === 'bio' ? (
          <BioView session={session} identities={identities} />
        ) : activeTab === 'chatbot' ? (
          <Chatbot session={session} />
        ) : (
          <Settings 
            session={session} 
            identities={identities}
            handleLinkIdentity={handleLinkIdentity}
            {...authMethods}
          />
        )}
      </main>
    </div>
  );
}
