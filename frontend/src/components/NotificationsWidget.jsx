import React, { useState, useEffect } from 'react';
import { Bell, Calendar, RefreshCcw, Check, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const NotificationsWidget = ({ session, refreshTrigger }) => {
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);

  const fetchReminders = async () => {
    try {
      setLoading(true);
      const res = await fetch('http://localhost:5000/api/reminders', {
        headers: { 'x-user-id': session?.user?.id }
      });
      if (res.ok) {
        const data = await res.json();
        setReminders(data.data || []);
      }
    } catch (error) {
      console.error('Failed to fetch reminders', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session?.user?.id) {
       fetchReminders();
    }
  }, [session, refreshTrigger]);


  const handleMarkDone = async (id) => {
    try {
      const res = await fetch(`http://localhost:5000/api/reminders/${id}/status`, {
        method: 'PATCH'
      });
      if (res.ok) {
        setReminders(prev => prev.filter(r => r.id !== id));
        setConfirmingId(null);
      }
    } catch (error) {
      console.error('Failed to update status', error);
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'CALENDAR': return <span title="Auto-synced Meeting">📅</span>;
      case 'HEALTH': return <span title="Relationship Health Alert">❄️</span>;
      case 'MANUAL': return <span title="Manual Reminder">🔔</span>;
      default: return <Bell size={16} />;
    }
  };

  const displayReminders = reminders.filter(r => r.type !== 'HEALTH');

  return (
    <div className="stat-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: '300px', position: 'relative' }}>
      <div className="stat-card-header" style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bell size={20} className="text-accent" />
          <h4 style={{ margin: 0 }}>Reminders</h4>
          {displayReminders.length > 0 && (
            <span style={{ background: 'var(--danger-color)', color: 'white', padding: '0.1rem 0.5rem', borderRadius: '1rem', fontSize: '0.8rem', fontWeight: 'bold' }}>
              {displayReminders.length}
            </span>
          )}
        </div>
      </div>

      <div style={{ overflowY: 'auto', flex: 1, paddingRight: '0.5rem' }}>
        {loading ? (
          <div className="empty-state">Loading reminders...</div>
        ) : displayReminders.length === 0 ? (
          <div className="empty-state" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', marginTop: '2rem' }}>
             <CheckCircle2 size={32} style={{ color: 'var(--success-color)' }} />
             <p>All caught up!</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {(showAll ? displayReminders : displayReminders.slice(0, 3)).map((reminder) => (
              <div key={reminder.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '0.75rem', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'rgba(0,0,0,0.02)', position: 'relative' }}>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <div style={{ fontSize: '1.25rem' }}>{getIcon(reminder.type)}</div>
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.9rem', color: 'var(--text-primary)' }}>{reminder.first_name} {reminder.last_name || reminder.contact_email}</strong>
                    <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.25rem', paddingRight: '0.5rem' }}>{reminder.description}</span>
                    <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--accent-color)', marginTop: '0.5rem', fontWeight: 'bold' }}>
                      {new Date(reminder.due_date).toLocaleString([], {
                        weekday: 'short', month: 'short', day: 'numeric',
                        hour: '2-digit', minute: '2-digit'
                      })}
                    </span>
                  </div>
                </div>

                {confirmingId === reminder.id ? (
                  <div className="confirmation-inline popup-anim" style={{
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.6rem', 
                    background: 'var(--surface-color)', 
                    padding: '0.5rem 0.8rem', 
                    borderRadius: '20px', 
                    border: '1px solid var(--success-color)',
                    boxShadow: '0 4px 15px rgba(25, 135, 84, 0.2)',
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    zIndex: 20
                  }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--success-color)' }}>Mark done?</span>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button 
                        onClick={() => handleMarkDone(reminder.id)} 
                        className="btn-hover-scale"
                        style={{ padding: '0.3rem 0.8rem', fontSize: '0.75rem', fontWeight: '600', background: 'var(--success-color)', color: 'white', border: 'none', borderRadius: '14px', cursor: 'pointer', transition: 'all 0.2s ease' }} 
                      >
                        Yes
                      </button>
                      <button 
                        onClick={() => setConfirmingId(null)} 
                        className="btn-hover-bg"
                        style={{ padding: '0.3rem 0.8rem', fontSize: '0.75rem', fontWeight: '600', background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-color)', borderRadius: '14px', cursor: 'pointer', transition: 'all 0.2s ease' }} 
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button 
                    onClick={() => setConfirmingId(reminder.id)} 
                    title="Mark as Done" 
                    className="mark-done-btn"
                    style={{ 
                      background: 'rgba(25, 135, 84, 0.1)', 
                      border: '1px solid rgba(25, 135, 84, 0.2)', 
                      cursor: 'pointer', 
                      padding: '0.4rem', 
                      borderRadius: '50%',
                      color: 'var(--success-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s ease',
                      marginLeft: '1rem',
                      flexShrink: 0
                    }}
                  >
                    <Check size={18} strokeWidth={3} />
                  </button>
                )}
              </div>
            ))}
            
            {displayReminders.length > 3 && (
              <button 
                onClick={() => setShowAll(!showAll)} 
                className="btn-link" 
                style={{ fontSize: '0.8rem', alignSelf: 'center', marginTop: '0.5rem' }}
              >
                {showAll ? 'Show Less' : `See All (${displayReminders.length})`}
              </button>
            )}
          </div>
        )}
      </div>
      <style>{`
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        
        .mark-done-btn:hover {
          background: var(--success-color) !important;
          color: white !important;
          transform: scale(1.1);
          box-shadow: 0 4px 10px rgba(25, 135, 84, 0.3);
        }
        
        .popup-anim {
          animation: popIn 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
          transform-origin: right center;
        }
        
        @keyframes popIn {
          0% { opacity: 0; transform: translateY(-50%) scale(0.9) translateX(20px); }
          100% { opacity: 1; transform: translateY(-50%) scale(1) translateX(0); }
        }
        
        .btn-hover-scale:hover { 
          transform: scale(1.05); 
          box-shadow: 0 2px 8px rgba(25, 135, 84, 0.3); 
        }
        .btn-hover-bg:hover { 
          background: var(--border-color) !important; 
          color: var(--text-primary) !important; 
        }
      `}</style>
    </div>
  );
};

export default NotificationsWidget;
