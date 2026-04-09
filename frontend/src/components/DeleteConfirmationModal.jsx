import React from 'react';
import { createPortal } from 'react-dom';
import { X, Trash2, AlertTriangle, Loader2 } from 'lucide-react';

export default function DeleteConfirmationModal({ isOpen, onClose, contact, onConfirm, loading }) {
  if (!isOpen || !contact) return null;

  const modalBody = (
    <div className="modal-overlay" style={{ background: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(8px)' }}>
      <div className="modal-content fade-in" style={{ maxWidth: '400px', width: '90%', padding: '0' }}>
        <div style={{ padding: '1.5rem', textAlign: 'center' }}>
          <div style={{ 
            width: '64px', 
            height: '64px', 
            borderRadius: '50%', 
            background: 'rgba(239, 68, 68, 0.1)', 
            color: 'var(--danger-color)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            margin: '0 auto 1.5rem auto'
          }}>
            <AlertTriangle size={32} />
          </div>
          
          <h2 style={{ fontSize: '1.25rem', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>Remove Contact?</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.5' }}>
            Are you sure you want to remove <strong style={{ color: 'var(--text-primary)' }}>{contact.name}</strong> from your list? This action cannot be undone.
          </p>

          <div style={{ 
            marginTop: '1.5rem', 
            padding: '1rem', 
            background: 'var(--hover-color)', 
            borderRadius: '8px', 
            textAlign: 'left',
            borderLeft: '4px solid var(--danger-color)'
          }}>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>Contact Details</p>
            <p style={{ fontSize: '1rem', color: 'var(--text-primary)' }}>{contact.name}</p>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{contact.email || 'No email provided'}</p>
          </div>
        </div>

        <div className="modal-footer" style={{ borderTop: '1px solid var(--border-color)', background: 'rgba(255, 255, 255, 0.02)' }}>
          <button onClick={onClose} className="btn btn-secondary" disabled={loading} style={{ width: '100%' }}>
            Cancel
          </button>
          <button 
            onClick={() => onConfirm(contact.id)} 
            className="btn btn-primary" 
            style={{ width: '100%', background: 'var(--danger-color)' }}
            disabled={loading}
          >
            {loading ? <Loader2 size={18} className="spin" /> : (
              <>
                <Trash2 size={18} />
                Remove
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalBody, document.body);
}
