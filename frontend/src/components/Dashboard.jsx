import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { Link2, LogOut, Loader2 } from 'lucide-react';

export default function Dashboard({ session }) {
  const [loading, setLoading] = useState({});
  const [identities, setIdentities] = useState([]);

  useEffect(() => {
    fetchIdentities();
    
    // Subscribe to auth changes to refresh identities when linked/unlinked
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      fetchIdentities();
    });
    
    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [session]);

  const fetchIdentities = async () => {
    const { data } = await supabase.auth.getUser();
    if (data?.user?.identities) {
      console.log('Fetched identities:', data.user.identities);
      console.log('Found identity providers:', data.user.identities.map(i => i.provider));
      setIdentities(data.user.identities);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  const handleLink = async (provider) => {
    setLoading(prev => ({ ...prev, [provider]: true }));
    try {
      const options = {
        redirectTo: window.location.origin + '/dashboard'
      };

      // Explicitly add scopes for Azure to ensure email is returned
      if (provider === 'azure') {
        options.scopes = 'openid profile email User.Read';
      }

      const { error } = await supabase.auth.linkIdentity({
        provider: provider,
        options
      });
      if (error) throw error;
      // Triggers browser redirect to OAuth provider
    } catch (error) {
      alert(`Error linking ${provider}: ${error.message}`);
    } finally {
      setLoading(prev => ({ ...prev, [provider]: false }));
    }
  };

  const handleUnlink = async (provider) => {
    setLoading(prev => ({ ...prev, [provider]: true }));
    try {
      const identity = identities.find(id => id.provider === provider);
      if (!identity) return;

      const { error } = await supabase.auth.unlinkIdentity(identity);
      if (error) throw error;
      
      // Notify Express Backend to remove synced files & events
      try {
        await fetch('http://localhost:5000/api/sync/remove', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ provider })
        });
      } catch (err) {
        console.warn('Backend sync removal failed. Is backend running?', err);
      }

      await fetchIdentities();
    } catch (error) {
      alert(`Error unlinking ${provider}: ${error.message}`);
    } finally {
      setLoading(prev => ({ ...prev, [provider]: false }));
    }
  };

  const isLinked = (provider) => {
    if (provider === 'azure') {
      return identities.some(id => id.provider === 'azure' || id.provider === 'microsoft' || id.provider === 'azuread');
    }
    return identities.some(id => id.provider === provider);
  };

  return (
    <div className="dashboard-container fade-in">
      <div className="dashboard-header">
        <div>
          <h1>Norma Dashboard</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Welcome, {session.user.email}</p>
        </div>
        <button className="btn btn-secondary" style={{ width: 'auto' }} onClick={handleSignOut}>
          <LogOut size={16} /> Sign Out
        </button>
      </div>

      <h2 style={{ marginBottom: '1.5rem', fontSize: '1.3rem' }}>Connected Accounts</h2>
      <div className="grid-cards">
        
        {/* Google Card */}
        <div className="integration-card">
          <div className="integration-header">
            <div className="integration-icon">
              <img src="https://www.svgrepo.com/show/475656/google-color.svg" width="24" height="24" alt="Google" />
            </div>
            <div className="integration-info">
              <h3>Google</h3>
              <p>Sync emails and calendar events</p>
            </div>
          </div>
          <div>
            {isLinked('google') ? (
              <span className="status-badge status-connected">Connected</span>
            ) : (
              <span className="status-badge status-disconnected">Not Connected</span>
            )}
          </div>
          <div style={{ marginTop: 'auto' }}>
            {isLinked('google') ? (
              <button 
                className="btn btn-secondary" 
                onClick={() => handleUnlink('google')}
                disabled={loading['google']}
              >
                {loading['google'] ? <Loader2 size={16} className="spin" /> : 'Unlink Account'}
              </button>
            ) : (
              <button 
                className="btn btn-secondary" 
                style={{ background: '#21262d' }}
                onClick={() => handleLink('google')}
                disabled={loading['google']}
              >
                <Link2 size={16} /> {loading['google'] ? 'Redirecting...' : 'Link Google Account'}
              </button>
            )}
          </div>
        </div>

        {/* Outlook Card */}
        <div className="integration-card">
          <div className="integration-header">
            <div className="integration-icon" style={{ background: '#0078d4', color: 'white' }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect width="20" height="16" x="2" y="4" rx="2"></rect>
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
              </svg>
            </div>
            <div className="integration-info">
              <h3>Microsoft Outlook</h3>
              <p>Sync Microsoft 365 events and emails</p>
            </div>
          </div>
          <div>
            {isLinked('azure') ? (
              <span className="status-badge status-connected">Connected</span>
            ) : (
              <span className="status-badge status-disconnected">Not Connected</span>
            )}
          </div>
          <div style={{ marginTop: 'auto' }}>
            {isLinked('azure') ? (
              <button 
                className="btn btn-secondary" 
                onClick={() => handleUnlink('azure')}
                disabled={loading['azure']}
              >
                {loading['azure'] ? <Loader2 size={16} className="spin" />  : 'Unlink Account'}
              </button>
            ) : (
              <button 
                className="btn btn-secondary" 
                style={{ background: '#21262d' }}
                onClick={() => handleLink('azure')}
                disabled={loading['azure']}
              >
                <Link2 size={16} /> {loading['azure'] ? 'Redirecting...' : 'Link Outlook Account'}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
