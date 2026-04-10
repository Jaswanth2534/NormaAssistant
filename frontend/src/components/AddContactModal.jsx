import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, User, Mail, Save, Loader2, AlertCircle, Phone, Building } from 'lucide-react';

export default function AddContactModal({ isOpen, onClose, session, onAdd, contactToEdit = null }) {
  const [formData, setFormData] = useState({ 
    name: contactToEdit?.name || '', 
    email: contactToEdit?.email || '',
    phone: contactToEdit?.phone || '',
    company: contactToEdit?.company || ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (contactToEdit) {
      setFormData({ 
        name: contactToEdit.name, 
        email: contactToEdit.email,
        phone: contactToEdit.phone || '',
        company: contactToEdit.company || ''
      });
    } else {
      setFormData({ name: '', email: '', phone: '', company: '' });
    }
  }, [contactToEdit, isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) return;

    setLoading(true);
    setError(null);
    try {
      const url = contactToEdit 
        ? `http://localhost:5000/api/contacts/${session.user.id}/${contactToEdit.id}`
        : 'http://localhost:5000/api/contacts/manual';
      
      const method = contactToEdit ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: session.user.id,
          contact: formData
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || `Failed to ${contactToEdit ? 'update' : 'add'} contact`);
      }

      setFormData({ name: '', email: '', phone: '', company: '' });
      onAdd();
      onClose();
    } catch (err) {
      console.error('Save Error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const modalBody = (
    <div className="modal-overlay" style={{ background: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(8px)' }}>
      <div className="modal-content fade-in" style={{ maxWidth: '450px', width: '90%' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="action-card-icon" style={{ width: '32px', height: '32px', borderRadius: '8px' }}>
              <User size={18} />
            </div>
            <h2 style={{ fontSize: '1.2rem', color: 'var(--text-primary)' }}>
              {contactToEdit ? 'Edit Contact' : 'Add New Contact'}
            </h2>
          </div>
          <button onClick={onClose} className="modal-close-btn">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: '1.5rem' }}>
          {error && (
            <div className="alert alert-error" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}
{/* ... form fields remain same ... */}

          <div className="form-group">
            <label>Full Name</label>
            <div style={{ position: 'relative' }}>
              <User size={18} className="input-icon" />
              <input 
                type="text" 
                className="form-control" 
                placeholder="John Doe" 
                style={{ paddingLeft: '40px' }}
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Email Address</label>
            <div style={{ position: 'relative' }}>
              <Mail size={18} className="input-icon" />
              <input 
                type="email" 
                className="form-control" 
                placeholder="john@example.com" 
                style={{ paddingLeft: '40px' }}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
          </div>
          <div className="form-group">
            <label>Phone Number</label>
            <div style={{ position: 'relative' }}>
              <Phone size={18} className="input-icon" />
              <input 
                type="text" 
                className="form-control" 
                placeholder="+1 234 567 890" 
                style={{ paddingLeft: '40px' }}
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Company / Organization</label>
            <div style={{ position: 'relative' }}>
              <Building size={18} className="input-icon" />
              <input 
                type="text" 
                className="form-control" 
                placeholder="Acme Corp" 
                style={{ paddingLeft: '40px' }}
                value={formData.company}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
              />
            </div>
          </div>

          <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <Loader2 size={18} className="spin" /> : (
                <>
                  <Save size={18} />
                  Save Contact
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalBody, document.body);
}
