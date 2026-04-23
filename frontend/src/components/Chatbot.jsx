import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, Send, Loader2, Sparkles, Tag, Calendar, Filter } from 'lucide-react';

export default function Chatbot({ session }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [messages, setMessages] = useState(() => {
    const saved = sessionStorage.getItem('chatbot_messages');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    sessionStorage.setItem('chatbot_messages', JSON.stringify(messages));
  }, [messages]);

  const [typeFilter, setTypeFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const submitQuery = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    const userMessage = { role: 'user', content: query.trim(), ts: Date.now() };
    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/chatbot/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: session.user.id,
          query: query.trim(),
          filters: {
            interactionType: typeFilter || null,
            tags: tagFilter ? [tagFilter] : [],
            dateFrom: dateFrom || null,
            dateTo: dateTo || null,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed');

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer || 'I found related interactions.',
          results: data.results || [],
          filtersApplied: data.filtersApplied || {},
          ts: Date.now(),
        },
      ]);
      setQuery('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%', position: 'relative' }}>
      {error && <div className="alert alert-error">{error}</div>}

      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.8rem', paddingBottom: '1rem' }}>
        {messages.length === 0 ? (
          <div className="integration-card" style={{ padding: '1rem', color: 'var(--text-secondary)' }}>
            <MessageSquare size={18} /> Ask anything about your interactions. Results are powered by semantic search.
          </div>
        ) : (
          messages.map((m, idx) => {
            const isUser = m.role === 'user';
            return (
              <div 
                key={idx} 
                className="integration-card" 
                style={{ 
                  padding: '1rem',
                  alignSelf: isUser ? 'flex-end' : 'flex-start',
                  maxWidth: '85%',
                  backgroundColor: isUser ? 'var(--primary-color, #6366f1)' : undefined,
                  color: isUser ? '#ffffff' : undefined
                }}
              >
                <div style={{ fontSize: '0.8rem', opacity: 0.8, marginBottom: '0.4rem', textTransform: 'capitalize' }}>
                  {m.role === 'user' ? 'You' : 'Assistant'}
                </div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>

                {m.role === 'assistant' && m.results?.length > 0 && (
                  <div style={{ marginTop: '0.8rem', display: 'grid', gap: '0.6rem' }}>
                    {m.results.map((r) => (
                      <div key={r.id} style={{ border: '1px solid var(--border-color)', borderRadius: '10px', padding: '0.7rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <strong>{r.contact_name || 'Unknown Contact'}</strong>
                          <span style={{ fontSize: '0.75rem', opacity: 0.7 }}>{new Date(r.date).toLocaleDateString()}</span>
                        </div>
                        <div style={{ fontSize: '0.85rem', opacity: 0.9, marginTop: '0.25rem' }}>{r.subject || r.summary || '(No Subject)'}</div>
                        <div style={{ fontSize: '0.8rem', opacity: 0.75, marginTop: '0.25rem' }}>
                          {(r.summary || r.content || '').slice(0, 220)}
                        </div>
                        <div style={{ marginTop: '0.5rem' }}>
                          <button
                            className="btn btn-secondary"
                            style={{ width: 'auto', padding: '0.35rem 0.6rem', fontSize: '0.8rem', color: 'var(--text-color)' }}
                            onClick={() => navigate(`/dashboard/bio/${r.contact_id}`)}
                          >
                            Open Bio
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="integration-card" style={{ padding: '1rem', position: 'sticky', bottom: '0', zIndex: 10, marginTop: 'auto' }}>
        <form onSubmit={submitQuery} style={{ display: 'grid', gap: '0.8rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.6rem' }}>
            <input
              className="form-control"
              placeholder='Ask: "Who did I discuss budget with in March?"'
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: 'auto' }}>
              {loading ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(120px, 1fr))', gap: '0.6rem' }}>
            <div>
              <label style={{ fontSize: '0.75rem', opacity: 0.8 }}><Filter size={12} /> Type</label>
              <select className="form-control" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="">All</option>
                <option value="meeting">Meeting</option>
                <option value="email">Email</option>
                <option value="note">Note</option>
                <option value="call">Call</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', opacity: 0.8 }}><Tag size={12} /> Tag</label>
              <input className="form-control" placeholder="e.g. Budget" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', opacity: 0.8 }}><Calendar size={12} /> From</label>
              <input className="form-control" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', opacity: 0.8 }}><Calendar size={12} /> To</label>
              <input className="form-control" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
