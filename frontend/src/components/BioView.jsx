import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Mail, Calendar, StickyNote, Plus, 
  Loader2, RefreshCw, Send, Trash2, Clock 
} from 'lucide-react';

/**
 * BioView Component
 * Pattern: Builder (UI is built by combining type-specific InteractionItems)
 */
export default function BioView({ session, identities }) {
  const { contactId } = useParams();
  const navigate = useNavigate();
  
  const getLocalISOString = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  };

  const [contact, setContact] = useState(null);
  const [interactions, setInteractions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(15);
  const [selectedInteraction, setSelectedInteraction] = useState(null);
  
  const [newInteraction, setNewInteraction] = useState({ 
    type: 'note', 
    subject: '',
    content: '', 
    date: getLocalISOString() 
  });

  useEffect(() => {
    loadData(true);
  }, [contactId]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (selectedInteraction || isAddModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [selectedInteraction, isAddModalOpen]);

  // Smart sender: pick the right linked account based on contact's email domain/source
  const getSenderEmail = () => {
    if (!contact) return null;
    const googleIdentity = identities?.find(i => i.provider === 'google');
    const outlookIdentity = identities?.find(i => i.provider === 'azure');
    const email = (contact.email || '').toLowerCase();
    const source = (contact.source || '').toLowerCase();

    const isOutlookContact = source === 'azure' || source === 'outlook' ||
      email.includes('@outlook.') || email.includes('@hotmail.') ||
      email.includes('@live.') || email.includes('@microsoft.');

    if (isOutlookContact && outlookIdentity?.email) return outlookIdentity.email;
    if (!isOutlookContact && googleIdentity?.email) return googleIdentity.email;
    // Fallback
    return googleIdentity?.email || outlookIdentity?.email || null;
  };

  const loadData = async (forceSync = false) => {
    if (forceSync) setSyncing(true);
    else setLoading(true);

    try {
      // 1. Fetch Contact Details
      const cRes = await fetch(`/api/contacts/${session.user.id}`);
      const cData = await cRes.json();
      const found = cData.contacts.find(c => c.id === contactId);
      setContact(found);

      // 2. Fetch Interactions
      const iRes = await fetch(`/api/interactions/${contactId}?supabase_id=${session.user.id}&sync=${forceSync}`);
      const iData = await iRes.json();
      setInteractions(iData.interactions || []);
    } catch (err) {
      console.error('Failed to load bio data:', err);
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  const handleAddManual = async (e) => {
    e.preventDefault();
    try {
      // 1. Trigger a sync first to ensure DB is up to date (as requested)
      setSyncing(true);
      await fetch(`/api/interactions/${contactId}?supabase_id=${session.user.id}&sync=true`);
      
      // 2. Save the manual interaction
      const res = await fetch(`/api/interactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newInteraction,
          interaction_type: newInteraction.type, // Map for backend
          user_id: session.user.id,
          contact_id: contactId
        })
      });
      if (res.ok) {
        setIsAddModalOpen(false);
        setNewInteraction({ 
          type: 'note', 
          subject: '',
          content: '', 
          date: getLocalISOString() 
        });
        await loadData(false); // Reload the combined view
      } else {
        const errData = await res.json();
        alert(`Error: ${errData.error || 'Failed to add interaction'}`);
      }
    } catch (err) {
      console.error('Save error:', err);
      alert('Network error. Check if backend is running.');
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '100px' }}>
        <Loader2 className="spin" size={48} color="var(--accent-color)" />
      </div>
    );
  }

  if (!contact) {
    return <div>Contact not found.</div>;
  }

  return (
    <div className="bio-view fade-in">
      <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="btn btn-secondary" onClick={() => navigate('/contacts')} style={{ width: 'auto' }}>
          <ArrowLeft size={18} /> Back to Contacts
        </button>
        <button className="btn btn-secondary" onClick={() => loadData(true)} disabled={syncing} style={{ width: 'auto' }}>
          <RefreshCw size={18} className={syncing ? 'spin' : ''} /> {syncing ? 'Syncing...' : 'Sync Now'}
        </button>
      </div>

      <div className="bio-header-card integration-card">
        <div style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
          <div className="avatar-large">{(contact.name || 'U').charAt(0)}</div>
          <div style={{ flex: 1 }}>
            <h2>{contact.name}</h2>
            <p style={{ color: 'var(--text-secondary)' }}>{contact.email || 'No email'}</p>
            <div style={{ marginTop: '1.5rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <button 
                  className="btn btn-primary" 
                  disabled={!contact.email}
                  onClick={() => {
                    const sender = getSenderEmail();
                    const mailtoUrl = sender
                      ? `mailto:${contact.email}?from=${encodeURIComponent(sender)}`
                      : `mailto:${contact.email}`;
                    window.location.href = mailtoUrl;
                  }}
                  style={{ 
                    opacity: contact.email ? 1 : 0.3,
                    cursor: contact.email ? 'pointer' : 'not-allowed',
                    padding: '0.6rem 1.25rem',
                    width: 'fit-content',
                    fontSize: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Send size={16} /> Send Email
                </button>
                
                <button 
                  className="btn btn-secondary" 
                  onClick={() => setIsAddModalOpen(true)}
                  style={{ 
                    padding: '0.6rem 1.25rem', 
                    width: 'fit-content',
                    fontSize: '0.9rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Plus size={16} /> Log Interaction
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="timeline-container">
        <h3>Interaction Timeline</h3>
        {interactions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
            <Clock size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
            <p>No interactions logged yet.</p>
          </div>
        ) : (
          <div className="timeline">
            {interactions.slice(0, visibleCount).map((item, idx) => {
              const type = (item.type || item.interaction_type || 'note').toLowerCase();
              return (
                <div key={item.id || idx} className="timeline-item">
                  <div className={`timeline-icon ${type}`}>
                    {type === 'email' ? <Mail size={16} /> : 
                     type === 'meeting' ? <Calendar size={16} /> : 
                     <StickyNote size={16} />}
                  </div>
                    <div 
                      className="timeline-content" 
                      onClick={() => setSelectedInteraction(item)}
                      style={{ cursor: 'pointer' }}
                      title="Click to view details"
                    >
                      <div className="timeline-date">
                        <span>{new Date(item.date).toLocaleString(undefined, { 
                          weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
                          hour: '2-digit', minute: '2-digit'
                        })}</span>
                        {item.external_id && <span className="sync-badge">Synced</span>}
                      </div>
                      <div className="timeline-text" style={{ fontWeight: '600', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {item.subject || (item.content?.length > 50 ? item.content.substring(0, 50) + '...' : item.content) || 'No Subject'}
                        {item.messages?.length > 1 && (
                          <span className="sync-badge" style={{ background: 'rgba(52, 152, 219, 0.1)', color: '#3498db', border: 'none' }}>
                            {item.messages.length} messages
                          </span>
                        )}
                      </div>
                    </div>
                </div>
              );
            })}
          </div>
        )}
        
        {interactions.length > visibleCount && (
          <div style={{ textAlign: 'center', marginTop: '2rem' }}>
            <button 
              className="btn btn-secondary" 
              onClick={() => setVisibleCount(prev => prev + 15)}
              style={{ width: 'auto', padding: '0.6rem 2rem' }}
            >
              Show More
            </button>
          </div>
        )}
      </div>

      {isAddModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px', minWidth: '450px', padding: '2.5rem' }}>
            <h3 style={{ marginBottom: '1.5rem', fontSize: '1.5rem' }}>Log New Interaction</h3>
            <form onSubmit={handleAddManual}>
              <div className="form-group">
                <label>Type</label>
                <select 
                  className="form-control"
                  value={newInteraction.type}
                  onChange={(e) => setNewInteraction({...newInteraction, type: e.target.value})}
                >
                  <option value="meeting">Meeting</option>
                  <option value="note">Note / Remark</option>
                </select>
              </div>
              <div className="form-group">
                <label>Date & Time</label>
                <input 
                  type="datetime-local" 
                  className="form-control"
                  value={newInteraction.date}
                  onChange={(e) => setNewInteraction({...newInteraction, date: e.target.value})}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" style={{ fontSize: '0.85rem' }}>Subject / Title</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder={newInteraction.type === 'note' ? 'e.g., Quick check-in' : 'e.g., Q1 Strategy Sync'}
                  value={newInteraction.subject}
                  onChange={(e) => setNewInteraction({ ...newInteraction, subject: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Note / Description</label>
                <textarea 
                  className="form-control"
                  rows="4"
                  required
                  value={newInteraction.content}
                  onChange={(e) => setNewInteraction({...newInteraction, content: e.target.value})}
                  placeholder="What was discussed?"
                ></textarea>
              </div>
              <div className="modal-actions" style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddModalOpen(false)} style={{ width: '100%', padding: '0.75rem' }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.75rem' }}>Save Interaction</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {selectedInteraction && createPortal(
        <div 
          className="detail-modal-overlay" 
          onClick={() => setSelectedInteraction(null)}
        >
          <div 
            className="modal-content detail-modal" 
            onClick={e => e.stopPropagation()}
            style={{ width: '100%', maxWidth: '850px' }}
          >
            <div className="detail-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1, paddingRight: '2rem' }}>
                  <span className="interaction-type-pill">
                    {(selectedInteraction.type || selectedInteraction.interaction_type || 'Note').toUpperCase()}
                  </span>
                  <h2 className="detail-subject">
                    {selectedInteraction.subject || 'Interaction Details'}
                  </h2>
                </div>
                <button 
                  className="btn-close" 
                  onClick={() => setSelectedInteraction(null)}
                >
                  <Plus size={24} style={{ transform: 'rotate(45deg)' }} />
                </button>
              </div>
            </div>

            <div className="detail-body">
              <div className="thread-container">
                {(selectedInteraction.messages || [selectedInteraction]).map((msg, idx) => (
                  <div key={msg.id || idx} className="thread-item">
                    <div className="thread-meta">
                      <span className="thread-label">
                        {idx === 0 ? 'Original Message' : 'Reply'}
                      </span>
                      <span className="thread-date">
                        <Clock size={12} /> {new Date(msg.date).toLocaleString()}
                      </span>
                    </div>
                    <div className="thread-content">
                      {msg.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="detail-footer">
              <RefreshCw size={14} /> Synced from {selectedInteraction.external_id ? (selectedInteraction.external_id.includes('outlook') ? 'Outlook' : 'Google') : 'Manual'}
            </div>
          </div>
        </div>,
        document.body
      )}

      <style>{`
        .detail-modal-overlay {
          position: fixed;
          top: 0 !important; 
          left: 0 !important; 
          right: 0 !important; 
          bottom: 0 !important;
          background: rgba(13, 17, 23, 0.9);
          backdrop-filter: blur(12px);
          display: flex;
          align-items: flex-start;
          justify-content: center;
          z-index: 99999 !important;
          padding-top: 5vh;
          padding-left: 1.5rem;
          padding-right: 1.5rem;
          padding-bottom: 5vh;
          overflow-y: auto;
          animation: modalFadeIn 0.2s ease-out;
        }
        @keyframes modalFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .modal-content {
          background: var(--surface-color);
          border: 1px solid var(--border-color);
          border-radius: 24px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
          width: 100%;
          max-width: 600px;
          position: relative;
          overflow: hidden;
        }
        .detail-modal {
          max-width: 850px;
          display: flex;
          flex-direction: column;
          margin-bottom: 2rem;
        }
        .detail-header {
          padding: 2.5rem 2.5rem 1.5rem;
          border-bottom: 1px solid var(--border-color);
          background: linear-gradient(to bottom, rgba(255,255,255,0.02), transparent);
        }
        .interaction-type-pill {
          display: inline-block;
          padding: 4px 12px;
          border-radius: 20px;
          background: rgba(99, 102, 241, 0.1);
          color: var(--accent-color);
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          margin-bottom: 1rem;
        }
        .detail-subject {
          margin: 0;
          font-size: 1.75rem;
          line-height: 1.3;
          color: var(--text-primary);
        }
        .detail-body {
          padding: 2rem 2.5rem;
        }
        .thread-container {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }
        .thread-item {
          background: rgba(255,255,255,0.02);
          border: 1px solid var(--border-color);
          border-radius: 12px;
          padding: 1.5rem;
          border-left: 4px solid var(--accent-color);
        }
        .thread-meta {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
          font-size: 0.85rem;
          color: var(--text-secondary);
        }
        .thread-label {
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--accent-color);
        }
        .thread-date {
          display: flex;
          align-items: center;
          gap: 0.25rem;
        }
        .thread-content {
          font-size: 0.95rem;
          line-height: 1.7;
          color: var(--text-primary);
          white-space: pre-wrap;
          word-break: break-word;
        }
        .detail-footer {
          padding: 1.5rem 2.5rem;
          border-top: 1px solid var(--border-color);
          font-size: 0.85rem;
          color: var(--text-secondary);
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .btn-close {
          background: none;
          border: none;
          color: var(--text-secondary);
          cursor: pointer;
          padding: 0.5rem;
          border-radius: 50%;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .btn-close:hover {
          background: rgba(255,255,255,0.05);
          color: var(--text-primary);
        }
        .bio-header-card { padding: 2rem; margin-bottom: 2rem; }
        .avatar-large { 
          width: 80px; height: 80px; border-radius: 50%; 
          background: var(--accent-gradient); display: flex; 
          align-items: center; justify-content: center; 
          font-size: 2.5rem; color: white; font-weight: bold;
        }
        .timeline-container { margin-top: 3rem; }
        .timeline { 
          position: relative; padding-left: 2rem; 
          border-left: 2px solid var(--border-color);
          margin-top: 1.5rem;
        }
        .timeline-item { position: relative; margin-bottom: 2rem; }
        .timeline-icon {
          position: absolute; left: -2.8rem; top: 0;
          width: 32px; height: 32px; border-radius: 50%;
          background: var(--surface-color); border: 2px solid var(--border-color);
          display: flex; align-items: center; justify-content: center;
          color: var(--text-secondary); z-index: 1;
        }
        .timeline-icon.email { color: var(--accent-color); border-color: var(--accent-color); }
        .timeline-icon.meeting { color: var(--success-color); border-color: var(--success-color); }
        .timeline-content {
          background: var(--surface-color); border: 1px solid var(--border-color);
          padding: 1.25rem; border-radius: 12px;
          transition: all 0.2s ease;
        }
        .timeline-content:hover {
          transform: translateX(4px);
          border-color: var(--accent-color);
          box-shadow: var(--shadow-sm);
        }
        .timeline-date { 
          font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 0.5rem;
          display: flex; justify-content: space-between;
        }
        .sync-badge { 
          background: rgba(99, 102, 241, 0.1); color: var(--accent-color);
          padding: 2px 8px; border-radius: 10px; font-size: 0.7rem; font-weight: bold;
        }
        .timeline-text { font-size: 1rem; line-height: 1.5; color: var(--text-primary); }
      `}</style>
    </div>
  );
}
