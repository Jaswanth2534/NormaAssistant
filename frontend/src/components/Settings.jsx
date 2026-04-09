import React from 'react';
import { Link2, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export default function Settings({ session }) {
  const { 
    loading, 
    isLinked, 
    handleLinkIdentity, 
    handleUnlinkIdentity,
    handleDeleteAccount 
  } = useAuth(session);

  return (
    <div className="settings-section fade-in">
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
                onClick={() => handleUnlinkIdentity('google')}
                disabled={loading['google']}
              >
                {loading['google'] ? <Loader2 size={16} className="spin" /> : 'Unlink Account'}
              </button>
            ) : (
              <button 
                className="btn btn-secondary" 
                style={{ background: '#21262d' }}
                onClick={() => handleLinkIdentity('google')}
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
                onClick={() => handleUnlinkIdentity('azure')}
                disabled={loading['azure']}
              >
                {loading['azure'] ? <Loader2 size={16} className="spin" />  : 'Unlink Account'}
              </button>
            ) : (
              <button 
                className="btn btn-secondary" 
                style={{ background: '#21262d' }}
                onClick={() => handleLinkIdentity('azure')}
                disabled={loading['azure']}
              >
                <Link2 size={16} /> {loading['azure'] ? 'Redirecting...' : 'Link Outlook Account'}
              </button>
            )}
          </div>
        </div>

      </div>

      <div className="settings-danger-zone">
        <h3>Danger Zone</h3>
        <p>Once you delete your account, there is no going back. Please be certain.</p>
        <button 
          className="btn btn-danger" 
          onClick={async () => {
            if (window.confirm('Are you absolutely sure you want to delete your account? This will permanently remove all your data.')) {
              try {
                await handleDeleteAccount();
              } catch (err) {
                // Error is handled in hook
              }
            }
          }}
          disabled={loading.delete}
        >
          {loading.delete ? <Loader2 size={16} className="spin" /> : 'Delete Account'}
        </button>
      </div>
    </div>
  );
}
