import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Mail, Search, RefreshCw, UserCheck, MoreVertical, 
  Plus, Upload, FileJson, Loader2, Edit2, Trash2 
} from 'lucide-react';
import { authStrategyFactory } from '../utils/AuthStrategies';
import ImportModal from './ImportModal';
import AddContactModal from './AddContactModal';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import CSVImportModal from './CSVImportModal';

export default function Contacts({ session, identities, handleLinkIdentity }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dbTokens, setDbTokens] = useState({});
  const [activeImportProvider, setActiveImportProvider] = useState(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isCSVModalOpen, setIsCSVModalOpen] = useState(false);
  const [contactToEdit, setContactToEdit] = useState(null);
  const [contactToDelete, setContactToDelete] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState(null);

  const navigate = useNavigate();

  useEffect(() => {
    loadLocalContacts();
    fetchBackendTokens();
  }, []);

  // Re-fetch backend metadata when identities change to keep UI in sync
  useEffect(() => {
    fetchBackendTokens();
  }, [identities]);

  const fetchBackendTokens = async () => {
    try {
      const response = await fetch(`http://localhost:5000/api/users/${session.user.id}`);
      const userData = await response.json();
      setDbTokens(userData.user || {});
    } catch (err) {
      console.warn('Failed to fetch backend tokens:', err);
    }
  };

  const loadLocalContacts = async () => {
    setLoading(true);
    try {
      const response = await fetch(`http://localhost:5000/api/contacts/${session.user.id}`);
      const data = await response.json();
      setContacts(data.contacts || []);
    } catch (error) {
      console.error('Error loading local contacts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenImport = (provider) => {
    const isLinked = identities.some(id => 
      provider === 'google' ? id.provider === 'google' : ['azure', 'microsoft', 'azuread'].includes(id.provider)
    );

    if (!isLinked) {
      navigate('/settings');
      return;
    }

    setActiveImportProvider(provider);
    setIsImportModalOpen(true);
  };

  const handleEditClick = (contact) => {
    setContactToEdit(contact);
    setIsAddModalOpen(true);
    setActiveMenuId(null);
  };

  const handleRemoveClick = (contact) => {
    setContactToDelete(contact);
    setIsDeleteModalOpen(true);
    setActiveMenuId(null);
  };

  const handleDeleteConfirm = async (id) => {
    setDeleteLoading(true);
    try {
      const response = await fetch(`http://localhost:5000/api/contacts/${session.user.id}/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        setContacts(contacts.filter(c => c.id !== id));
        setIsDeleteModalOpen(false);
        setContactToDelete(null);
      } else {
        throw new Error('Failed to delete contact');
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleCSVImport = async (contactsToImport) => {
    try {
      const response = await fetch('http://localhost:5000/api/contacts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: session.user.id,
          contacts: contactsToImport
        })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Import failed');
      
      await loadLocalContacts();
    } catch (err) {
      throw err; // CSVModal will handle showing error
    }
  };

  const toggleMenu = (e, id) => {
    e.stopPropagation();
    setActiveMenuId(activeMenuId === id ? null : id);
  };

  const filteredContacts = contacts.filter(contact => 
    (contact.name?.toLowerCase() || '').includes(searchQuery.toLowerCase()) ||
    (contact.email?.toLowerCase() || '').includes(searchQuery.toLowerCase())
  );

  return (
    <div className="contacts-section fade-in">
      {/* Action Dashboard */}
      <div className="contacts-action-grid">
        <div className="action-card" onClick={() => setIsAddModalOpen(true)}>
          <div className="action-card-icon"><Plus size={24} /></div>
          <div>
            <h4>Add Contact</h4>
            <p>Standard manual entry</p>
          </div>
        </div>
        
         <div className="action-card" onClick={() => setIsCSVModalOpen(true)}>
          <div className="action-card-icon" style={{ background: 'rgba(25, 135, 83, 0.1)', color: 'var(--success-color)' }}>
            <FileJson size={24} />
          </div>
          <div>
            <h4>Import CSV</h4>
            <p>Upload from spreadsheets</p>
          </div>
        </div>

        <div 
          className="action-card" 
          onClick={() => handleOpenImport('google')}
          style={{ opacity: identities.some(id => id.provider === 'google') ? 1 : 0.6 }}
        >
          <div className="integration-icon">
            <img src="/icons/google.svg" width="24" height="24" alt="Google" />
          </div>
          <div>
            <h4>Import Google</h4>
            <p>{identities.some(id => id.provider === 'google') ? 'Select from your contacts' : 'Connect in Settings first'}</p>
          </div>
        </div>

        <div 
          className="action-card" 
          onClick={() => handleOpenImport('azure')}
          style={{ opacity: identities.some(id => ['azure', 'microsoft', 'azuread'].includes(id.provider)) ? 1 : 0.6 }}
        >
          <div className="integration-icon" style={{ background: 'white' }}>
            <img src="/icons/outlook.svg" width="24" height="24" alt="Microsoft" />
          </div>
          <div>
            <h4>Import Outlook</h4>
            <p>{identities.some(id => ['azure', 'microsoft', 'azuread'].includes(id.provider)) ? 'Select from Outlook' : 'Connect in Settings first'}</p>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h3 style={{ fontSize: '1.3rem' }}>Your Contacts ({contacts.length})</h3>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              className="form-control" 
              placeholder="Search local contacts..." 
              style={{ paddingLeft: '40px', width: '250px' }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button className="btn btn-secondary" onClick={loadLocalContacts} disabled={loading} style={{ width: 'auto' }}>
            <RefreshCw size={18} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {loading && contacts.length === 0 ? (
         <div style={{ textAlign: 'center', padding: '4rem' }}>
           <Loader2 size={48} className="spin" style={{ color: 'var(--accent-color)', opacity: 0.5 }} />
         </div>
      ) : contacts.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-secondary)', background: 'var(--surface-color)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
          <Mail size={48} style={{ marginBottom: '1rem', opacity: 0.5 }} />
          <h3>No contacts saved yet</h3>
          <p>Use the action cards above to import or add contacts to your permanent list.</p>
        </div>
      ) : (
        <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
          {filteredContacts.map(contact => (
            <div key={contact.id} className="integration-card" style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <div style={{ 
                    width: '48px', 
                    height: '48px', 
                    borderRadius: '50%', 
                    background: 'var(--accent-gradient)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontWeight: 'bold',
                    fontSize: '1.2rem'
                  }}>
                    {(contact.name || 'U').charAt(0)}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', marginBottom: '0.1rem' }}>{contact.name}</h3>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      {contact.email || 'No email provided'}
                    </p>
                  </div>
                </div>
                <div style={{ position: 'relative' }}>
                  <button 
                    onClick={(e) => toggleMenu(e, contact.id)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}
                  >
                    <MoreVertical size={18} />
                  </button>

                  {activeMenuId === contact.id && (
                    <div className="action-dropdown" style={{ 
                      position: 'absolute', 
                      right: 0, 
                      top: '100%', 
                      zIndex: 10,
                      background: 'var(--surface-color)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      boxShadow: 'var(--shadow-lg)',
                      minWidth: '120px',
                      padding: '4px'
                    }}>
                      <button className="dropdown-item" onClick={() => handleEditClick(contact)}>
                        <Edit2 size={14} /> Edit
                      </button>
                      <button className="dropdown-item" onClick={() => handleRemoveClick(contact)} style={{ color: 'var(--danger-color)' }}>
                        <Trash2 size={14} /> Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>
              
              <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-secondary" style={{ padding: '0.5rem', fontSize: '0.8rem' }}>
                  Send Email
                </button>
                <button className="btn btn-primary" style={{ padding: '0.5rem', fontSize: '0.8rem' }}>
                  <UserCheck size={14} /> View Bio
                </button>
              </div>

              <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                  Source: {contact.source}
                </span>
                {contact.source === 'google' ? (
                  <img src="/icons/google.svg" width="16" height="16" alt="google" />
                ) : contact.source === 'azure' ? (
                  <img src="/icons/outlook.svg" width="16" height="16" alt="azure" />
                ) : (
                  <Plus size={16} />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Import Modal */}
      <ImportModal 
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        provider={activeImportProvider}
        session={session}
        dbTokens={dbTokens}
        onImport={loadLocalContacts}
        onReAuth={handleLinkIdentity}
      />

      <AddContactModal 
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setContactToEdit(null);
        }}
        session={session}
        onAdd={loadLocalContacts}
        contactToEdit={contactToEdit}
      />
      <DeleteConfirmationModal 
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setContactToDelete(null);
        }}
        contact={contactToDelete}
        onConfirm={handleDeleteConfirm}
        loading={deleteLoading}
      />

      <CSVImportModal 
        isOpen={isCSVModalOpen}
        onClose={() => setIsCSVModalOpen(false)}
        onImport={handleCSVImport}
        userId={session.user.id}
      />
    </div>
  );
}
