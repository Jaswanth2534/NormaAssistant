import React, { useState } from 'react';
import { Plus, Search, MoreVertical, X } from 'lucide-react';

interface Contact {
  id: string;
  name: string;
  email: string;
  company: string;
  tags: string[];
}

const mockContacts: Contact[] = [
  { id: '1', name: 'Alice Walker', email: 'alice@quantum.inc', company: 'Quantum HQ', tags: ['#Engineering', '#Lead'] },
  { id: '2', name: 'Bob Smith', email: 'bob.s@acmecorp.com', company: 'Acme Corp', tags: ['#Sales', '#FollowUp'] },
];

export function Contacts() {
  const [contacts, setContacts] = useState<Contact[]>(mockContacts);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // New contact form state
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newTags, setNewTags] = useState('');

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    const newContact: Contact = {
      id: Math.random().toString(36).substring(7),
      name: newName,
      email: newEmail,
      company: newCompany,
      tags: newTags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0)
    };
    setContacts([newContact, ...contacts]);
    setIsModalOpen(false);
    // Reset form
    setNewName('');
    setNewEmail('');
    setNewCompany('');
    setNewTags('');
  };

  const filteredContacts = contacts.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    c.company.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col w-full h-full p-8 animate-fade-in">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 600, marginBottom: '4px' }}>Contacts</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Manage your network and review interactions.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={18} />
          <span>Add Contact</span>
        </button>
      </div>

      <div className="glass-panel p-6" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div className="flex items-center gap-4 mb-6">
          <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              placeholder="Search contacts..." 
              className="input-field w-full"
              style={{ paddingLeft: '40px' }}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
          <button className="btn btn-secondary">Filter</button>
        </div>

        <div className="w-full" style={{ overflowY: 'auto' }}>
          <table className="w-full" style={{ borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '12px 16px', color: 'var(--text-secondary)', fontWeight: 500 }}>Name</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-secondary)', fontWeight: 500 }}>Company</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-secondary)', fontWeight: 500 }}>Email Address</th>
                <th style={{ padding: '12px 16px', color: 'var(--text-secondary)', fontWeight: 500 }}>Tags</th>
                <th style={{ padding: '12px 16px', width: '50px' }}></th>
              </tr>
            </thead>
            <tbody>
              {filteredContacts.map(contact => (
                <tr key={contact.id} style={{ borderBottom: '1px solid var(--border-color)', transition: 'background 0.2s', ...({ padding: '10px 0' }) }} className="hover:bg-slate-800/50">
                  <td style={{ padding: '16px' }}>
                    <div className="flex flex-col">
                      <span style={{ fontWeight: 500 }}>{contact.name}</span>
                    </div>
                  </td>
                  <td style={{ padding: '16px', color: 'var(--text-secondary)' }}>{contact.company}</td>
                  <td style={{ padding: '16px', color: 'var(--text-secondary)' }}>{contact.email}</td>
                  <td style={{ padding: '16px' }}>
                    <div className="flex gap-2">
                       {contact.tags.map(tag => (
                         <span key={tag} style={{ 
                           background: 'rgba(59, 130, 246, 0.1)', 
                           color: 'var(--accent-color)', 
                           padding: '2px 8px', 
                           borderRadius: '12px',
                           fontSize: '0.75rem',
                           border: '1px solid rgba(59, 130, 246, 0.2)'
                         }}>
                           {tag}
                         </span>
                       ))}
                    </div>
                  </td>
                  <td style={{ padding: '16px', textAlign: 'right' }}>
                    <button style={{ color: 'var(--text-secondary)' }}><MoreVertical size={18} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div className="glass-panel w-full max-w-md p-6 animate-fade-in" style={{ backgroundColor: 'var(--bg-color)', border: '1px solid var(--border-color)' }}>
            <div className="flex justify-between items-center mb-6">
              <h3 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Add New Contact</h3>
              <button onClick={() => setIsModalOpen(false)} style={{ color: 'var(--text-secondary)' }}><X size={20} /></button>
            </div>
            
            <form onSubmit={handleAddContact} className="flex flex-col gap-4">
              <div className="input-group">
                <label>Full Name</label>
                <input required type="text" className="input-field" value={newName} onChange={e => setNewName(e.target.value)} />
              </div>
              <div className="input-group">
                <label>Email Address</label>
                <input required type="email" className="input-field" value={newEmail} onChange={e => setNewEmail(e.target.value)} />
              </div>
              <div className="input-group">
                <label>Company</label>
                <input type="text" className="input-field" value={newCompany} onChange={e => setNewCompany(e.target.value)} />
              </div>
              <div className="input-group">
                <label>Tags (comma separated)</label>
                <input type="text" className="input-field" placeholder="#Lead, #FollowUp" value={newTags} onChange={e => setNewTags(e.target.value)} />
              </div>
              
              <div className="flex gap-4 mt-6">
                <button type="button" className="btn btn-secondary w-full" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary w-full">Save Contact</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
