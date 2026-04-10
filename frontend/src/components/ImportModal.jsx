import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, Check, Loader2, AlertCircle } from 'lucide-react';
import { authStrategyFactory, TokenExpiredError } from '../utils/AuthStrategies';

export default function ImportModal({ isOpen, onClose, provider, session, dbTokens, onImport, onReAuth }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (isOpen && provider) {
      loadProviderContacts();
    } else {
      setContacts([]);
      setSelectedIds(new Set());
      setError(null);
    }
  }, [isOpen, provider]);

  const loadProviderContacts = async () => {
    setLoading(true);
    setError(null);
    try {
      const strategy = authStrategyFactory.getStrategy(provider);
      // Now fetching via backend proxy using user_id. 
      // The backend handles the tokens and refreshes automatically.
      const rawContacts = await strategy.fetchContacts(session.user.id);
      setContacts(rawContacts || []);
    } catch (err) {
      if (err instanceof TokenExpiredError) {
        console.log(`Detected expired ${provider} token, triggering auto-re-auth...`);
        setError(`Session expired. Refreshing ${provider} connection...`);
        // Small delay to allow user to see the message
        setTimeout(() => {
          onReAuth(provider);
        }, 1500);
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (id) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleImport = async () => {
    if (selectedIds.size === 0) return;
    
    setImporting(true);
    setError(null);
    try {
      const selectedContacts = contacts
        .filter(c => selectedIds.has(c.id))
        .map(c => ({
          name: c.name,
          email: c.email,
          source: provider,
          provider_id: c.id
        }));

      const response = await fetch('http://localhost:5000/api/contacts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: session.user.id,
          contacts: selectedContacts
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to import contacts');
      }
      
      onImport();
      onClose();
    } catch (err) {
      console.error('Import Error:', err);
      setError('Import failed: ' + err.message);
    } finally {
      setImporting(false);
    }
  };

  if (!isOpen) return null;

  const filtered = contacts.filter(c => 
    (c.name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) || 
    (c.email?.toLowerCase() || '').includes(searchQuery.toLowerCase())
  );

  const modalBody = (
    <div className="modal-overlay" style={{ background: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(8px)' }}>
      <div className="modal-content fade-in" style={{ maxWidth: '600px', width: '90%', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <img 
              src={provider === 'google' ? '/icons/google.svg' : '/icons/outlook.svg'} 
              width="24" height="24" alt={provider} 
            />
            <h2 style={{ fontSize: '1.2rem', color: 'var(--text-primary)' }}>Import from {provider === 'google' ? 'Google' : 'Outlook'}</h2>
          </div>
          <button onClick={onClose} className="modal-close-btn">
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-color)' }}>
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Search provider contacts..." 
              style={{ paddingLeft: '40px' }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '1rem' }}>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '3rem' }}>
              <Loader2 size={32} className="spin" style={{ color: 'var(--accent-color)', marginBottom: '1rem' }} />
              <p style={{ color: 'var(--text-secondary)' }}>Loading your contacts...</p>
            </div>
          ) : error ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--danger-color)' }}>
              <AlertCircle size={40} style={{ marginBottom: '1rem' }} />
              <p style={{ marginBottom: '1.5rem' }}>{error}</p>
              
              {error.includes('Backend refresh keys missing') ? (
                <button 
                  onClick={() => {
                    onClose();
                    window.location.href = '/settings';
                  }} 
                  className="btn btn-primary"
                  style={{ width: 'auto' }}
                >
                  Go to Settings & Re-link
                </button>
              ) : (
                <button 
                  onClick={loadProviderContacts}
                  className="btn btn-secondary"
                  style={{ width: 'auto' }}
                >
                  Retry Connection
                </button>
              )}
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <p>No contacts found to import.</p>
            </div>
          ) : (
            <div className="contact-selection-list">
              {filtered.map(contact => (
                <div 
                  key={contact.id} 
                  className={`selection-item ${selectedIds.has(contact.id) ? 'selected' : ''}`}
                  onClick={() => toggleSelect(contact.id)}
                >
                  <div className="selection-checkbox">
                    {selectedIds.has(contact.id) && <Check size={14} />}
                  </div>
                  <div className="selection-info">
                    <span className="selection-name" style={{ color: 'var(--text-primary)' }}>{contact.name}</span>
                    <span className="selection-email">{contact.email}</span>
                  </div>
                </div>
              ))}
            </div>
          ) }
        </div>

        <div className="modal-footer">
          <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            {selectedIds.size} contacts selected
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button onClick={onClose} className="btn btn-secondary" style={{ width: 'auto' }}>Cancel</button>
            <button 
              onClick={handleImport} 
              className="btn btn-primary" 
              style={{ width: 'auto' }}
              disabled={selectedIds.size === 0 || importing}
            >
              {importing ? <Loader2 size={16} className="spin" /> : 'Import Selected'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalBody, document.body);
}
