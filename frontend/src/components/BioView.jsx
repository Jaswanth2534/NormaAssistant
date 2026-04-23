import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Mail, Calendar, StickyNote, Plus, 
  Loader2, RefreshCw, Send, Clock, Sparkles,
  Tag, User, X, ChevronDown, Search, Filter,
  Activity, Bell
} from 'lucide-react';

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
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [reminderForm, setReminderForm] = useState({ date: getLocalISOString(), content: '' });

  // Timeline view: 'raw' | 'expert'
  const [timelineView, setTimelineView] = useState('raw');
  // Per-card toggle: map of interaction.id -> 'raw' | 'ai'
  const [cardViews, setCardViews] = useState({});

  // Modal tabs: 'quick' | 'expert'
  const [logMode, setLogMode] = useState('quick');

  // Quick Log form state
  const [quickForm, setQuickForm] = useState({ type: 'note', subject: '', content: '', date: getLocalISOString() });

  // Expert Log state
  const [expertRawText, setExpertRawText] = useState('');
  const [expertAnalyzing, setExpertAnalyzing] = useState(false);
  const [expertAnalyzed, setExpertAnalyzed] = useState(null); // null or metadata object
  const [expertPrevAnalyzed, setExpertPrevAnalyzed] = useState(null); // for "Previous Summary"
  const [expertError, setExpertError] = useState('');
  const [expertNewTag, setExpertNewTag] = useState('');
  const [expertNewEntity, setExpertNewEntity] = useState('');

  // Expert View filters
  const [filterTags, setFilterTags] = useState([]);
  const [filterEntities, setFilterEntities] = useState([]);
  const [filterType, setFilterType] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [showMoreTags, setShowMoreTags] = useState(false);
  const TAGS_VISIBLE_DEFAULT = 5;

  useEffect(() => { loadData(true); }, [contactId]);

  useEffect(() => {
    if (selectedInteraction || isAddModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [selectedInteraction, isAddModalOpen]);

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
    return googleIdentity?.email || outlookIdentity?.email || null;
  };

  const loadData = async (forceSync = false) => {
    try {
      if (loading) setLoading(true);
      const t0 = performance.now();

      // 1. Initial Fast Fetch: Load from Database in parallel
      const [cRes, iRes] = await Promise.all([
        fetch(`/api/contacts/${session.user.id}`),
        fetch(`/api/interactions/${contactId}?supabase_id=${session.user.id}&sync=false`)
      ]);

      const t1 = performance.now();

      const cData = await cRes.json();
      const iData = await iRes.json();

      const found = cData.contacts.find(c => c.id === contactId);
      setContact(found);
      setInteractions(iData.interactions || []);

      const t2 = performance.now();
      console.log(`[Timer Frontend] loadData sync=false:
  Network Wait: ${(t1 - t0).toFixed(0)} ms
  JSON + React State: ${(t2 - t1).toFixed(0)} ms
  Total block: ${(t2 - t0).toFixed(0)} ms`);

      // Unblock UI immediately
      setLoading(false);

      // Task 5: Background AI enrichment & Reminder Cleanup
      const cName = found?.name || '';
      fetch(`/api/interactions/enrich/${contactId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactName: cName }),
      }).catch(() => {});
      
      fetch('/api/reminders/cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': session.user.id }
      }).catch(() => {});

      // 2. Background Provider Sync
      if (forceSync) {
        setSyncing(true);
        const syncRes = await fetch(`/api/interactions/${contactId}?supabase_id=${session.user.id}&sync=true`);
        const syncData = await syncRes.json();
        // Update interactions seamlessly
        setInteractions(syncData.interactions || []);
      }
    } catch (err) {
      console.error('Failed to load bio data:', err);
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  // ─── Quick Log Submit ───
  const handleQuickLogSave = async (e) => {
    e.preventDefault();
    try {
      setSyncing(true);
      await fetch(`/api/interactions/${contactId}?supabase_id=${session.user.id}&sync=true`);
      const res = await fetch('/api/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...quickForm,
          interaction_type: quickForm.type,
          user_id: session.user.id,
          contact_id: contactId,
          contact_name: contact?.name || '',
        }),
      });
      if (res.ok) {
        closeModal();
        await loadData(false);
      } else {
        const err = await res.json();
        alert(`Error: ${err.error || 'Failed to save'}`);
      }
    } catch (err) {
      alert('Network error.');
    } finally {
      setSyncing(false);
    }
  };

  // ─── Expert Log: Analyze ───
  const handleAnalyze = async () => {
    if (!expertRawText.trim()) { setExpertError('Please write something to analyze.'); return; }
    setExpertAnalyzing(true);
    setExpertError('');
    // Save current analyzed result as previous before overwriting
    if (expertAnalyzed) setExpertPrevAnalyzed({ ...expertAnalyzed });
    setExpertAnalyzed(null);
    try {
      const res = await fetch('/api/interactions/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: expertRawText, contactName: contact?.name || '' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');

      // Fix: if AI detected just a date (midnight), keep the date but use current local time
      let resolvedDate = getLocalISOString();
      if (data.metadata.detectedDate) {
        const aiDate = new Date(data.metadata.detectedDate);
        const now = new Date();
        // If the AI gave us a bare date (time == 00:00:00 UTC), inject current local time
        if (aiDate.getUTCHours() === 0 && aiDate.getUTCMinutes() === 0) {
          aiDate.setHours(now.getHours(), now.getMinutes(), 0, 0);
        }
        // Format to datetime-local value (YYYY-MM-DDTHH:mm)
        const pad = n => String(n).padStart(2, '0');
        resolvedDate = `${aiDate.getFullYear()}-${pad(aiDate.getMonth()+1)}-${pad(aiDate.getDate())}T${pad(aiDate.getHours())}:${pad(aiDate.getMinutes())}`;
      }

      // Include contact name in entities if not already present
      const entities = data.metadata.entities || [];
      const cName = contact?.name || '';
      if (cName && !entities.some(e => e.toLowerCase() === cName.toLowerCase())) {
        entities.unshift(cName);
      }

      setExpertAnalyzed({
        ...data.metadata,
        entities,
        date: resolvedDate,
      });
    } catch (err) {
      setExpertError(err.message);
    } finally {
      setExpertAnalyzing(false);
    }
  };

  // ─── Expert Log: Save ───
  const handleExpertSave = async () => {
    if (!expertAnalyzed) return;
    try {
      setSyncing(true);
      const res = await fetch('/api/interactions/ai-save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: session.user.id,
          contact_id: contactId,
          rawText: expertRawText,
          date: expertAnalyzed.date,
          ai_metadata: {
            summary: expertAnalyzed.summary,
            tags: expertAnalyzed.tags,
            entities: expertAnalyzed.entities,
            interactionType: expertAnalyzed.interactionType,
            detectedDate: expertAnalyzed.date,
          },
        }),
      });
      if (res.ok) {
        closeModal();
        await loadData(false);
      } else {
        const err = await res.json();
        alert(`Error: ${err.error}`);
      }
    } catch (err) {
      alert('Network error.');
    } finally {
      setSyncing(false);
    }
  };

  const closeModal = () => {
    setIsAddModalOpen(false);
    setLogMode('quick');
    setQuickForm({ type: 'note', subject: '', content: '', date: getLocalISOString() });
    setExpertRawText('');
    setExpertAnalyzed(null);
    setExpertError('');
  };

  const handleReminderSave = async (e) => {
    e.preventDefault();
    try {
      setSyncing(true);
      const res = await fetch('/api/reminders', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': session.user.id
        },
        body: JSON.stringify({
          contact_id: contactId,
          type: 'MANUAL',
          due_date: reminderForm.date,
          description: reminderForm.content
        }),
      });
      if (res.ok) {
        setIsReminderModalOpen(false);
        setReminderForm({ date: getLocalISOString(), content: '' });
        alert('Reminder set successfully!');
        await loadData(false);
      } else {
        const errData = await res.json();
        alert(`Error: ${errData.error || 'Failed to set reminder'}`);
      }
    } catch (err) {
      alert('Network error.');
    } finally {
      setSyncing(false);
    }
  };

  // ─── Card view toggle ───
  const toggleCardView = (id) => setCardViews(prev => ({
    ...prev, [id]: prev[id] === 'ai' ? 'raw' : 'ai'
  }));

  // ─── Expert filter: aggregate all tags ───
  // allTags sorted by count descending
  const allTags = useMemo(() => {
    const tagCount = {};
    interactions.forEach(i => {
      (i.ai_metadata?.tags || i.tags || []).forEach(t => {
        tagCount[t] = (tagCount[t] || 0) + 1;
      });
    });
    return Object.entries(tagCount)
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag);
  }, [interactions]);

  // Heatmap: count interactions per day for the last 6 months
  const heatmapData = useMemo(() => {
    const counts = {};
    interactions.forEach(i => {
      const day = new Date(i.date).toISOString().split('T')[0];
      counts[day] = (counts[day] || 0) + 1;
    });
    return counts;
  }, [interactions]);

  const allEntities = useMemo(() => {
    const set = new Set();
    interactions.forEach(i => (i.ai_metadata?.entities || []).forEach(e => set.add(e)));
    return Array.from(set).sort();
  }, [interactions]);

  // Heatmap helper component
  const InteractionHeatmap = ({ data }) => {
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    
    // Start 1 year ago (52 weeks + current partial week)
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - 364); 
    // Align to Sunday
    while (startDate.getDay() !== 0) startDate.setDate(startDate.getDate() - 1);

    const weeks = [];
    let currentWeek = [];
    let tempDate = new Date(startDate);
    const monthLabels = [];

    // Up to today
    while (tempDate <= today) {
      const iso = tempDate.toISOString().split('T')[0];
      const count = data[iso] || 0;
      const level = count === 0 ? 0 : count < 2 ? 1 : count < 4 ? 2 : 3;
      
      if (tempDate.getDate() === 1) {
        // Only add month label if it's far enough from the last one (at least 2 weeks)
        const lastLabel = monthLabels[monthLabels.length - 1];
        if (!lastLabel || (weeks.length - lastLabel.weekIndex) >= 2) {
          monthLabels.push({ weekIndex: weeks.length, name: tempDate.toLocaleDateString(undefined, { month: 'short' }) });
        }
      }

      currentWeek.push({ date: iso, count, level });
      
      if (tempDate.getDay() === 6) { // Saturday
        weeks.push(currentWeek);
        currentWeek = [];
      }
      tempDate.setDate(tempDate.getDate() + 1);
    }
    if (currentWeek.length > 0) {
      // Pad end of last week if needed
      while (currentWeek.length < 7) currentWeek.push({ date: '', count: 0, level: 0, placeholder: true });
      weeks.push(currentWeek);
    }

    return (
      <div className="heatmap-card">
        <div className="heatmap-header">
           <span className="heatmap-title"><Activity size={14} /> Interaction Pulse</span>
           <span className="heatmap-subtitle">{Object.values(data).reduce((a, b) => a + b, 0)} interactions</span>
        </div>
        
        <div className="heatmap-scroll-area">
          <div className="heatmap-grid-container">
            <div className="heatmap-month-labels">
              <span></span> {/* Offset for day labels column */}
              {monthLabels.map((m, i) => (
                <span key={i} style={{ gridColumnStart: m.weekIndex + 2 }}>{m.name}</span>
              ))}
            </div>
            
            <div className="heatmap-grid" style={{ 
              display: 'grid', 
              gridTemplateColumns: `35px repeat(${weeks.length}, 1fr)`,
              gap: '4px'
            }}>
              {/* Row Labels (Column 1) */}
              <div className="day-label" style={{ gridRow: 2, gridColumn: 1, alignSelf: 'center' }}>Mon</div>
              <div className="day-label" style={{ gridRow: 4, gridColumn: 1, alignSelf: 'center' }}>Wed</div>
              <div className="day-label" style={{ gridRow: 6, gridColumn: 1, alignSelf: 'center' }}>Fri</div>
              
              {/* Flattened Data Cells */}
              {weeks.map((week, widx) => (
                <React.Fragment key={widx}>
                  {week.map((day, didx) => (
                    <div 
                      key={day.date || `cell-${widx}-${didx}`}
                      className={`heatmap-cell level-${day.level} ${day.placeholder ? 'placeholder' : ''}`} 
                      style={{ 
                        gridColumn: widx + 2, 
                        gridRow: didx + 1, 
                        width: '100%', 
                        aspectRatio: '1/1' 
                      }}
                      title={day.date ? `${day.date}: ${day.count} interactions` : ''}
                    />
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
        
        <div className="heatmap-footer">
          <div className="heatmap-legend">
            <span>Less</span>
            {[0, 1, 2, 3].map(l => <div key={l} className={`heatmap-cell level-${l}`} style={{ width: '10px', height: '10px' }}></div>)}
            <span>More</span>
          </div>
        </div>
      </div>
    );
  };

  // ─── Filtered expert interactions ───
  const expertFiltered = useMemo(() => {
    return interactions.filter(i => {
      if (filterTags.length > 0) {
        const iTags = i.ai_metadata?.tags || i.tags || [];
        if (!filterTags.every(t => iTags.includes(t))) return false;
      }
      if (filterType) {
        const iType = (i.ai_metadata?.interactionType || i.type || '').toLowerCase();
        if (iType !== filterType) return false;
      }
      if (filterEntities.length > 0) {
        const iEntities = (i.ai_metadata?.entities || []).map(e => e.toLowerCase());
        if (!filterEntities.some(e => iEntities.includes(e.toLowerCase()))) return false;
      }
      if (filterDateFrom && new Date(i.date) < new Date(filterDateFrom)) return false;
      if (filterDateTo && new Date(i.date) > new Date(filterDateTo + 'T23:59')) return false;
      if (filterSearch) {
        const q = filterSearch.toLowerCase();
        const summary = (i.ai_metadata?.summary || i.subject || i.content || '').toLowerCase();
        if (!summary.includes(q)) return false;
      }
      return true;
    });
  }, [interactions, filterTags, filterType, filterEntities, filterDateFrom, filterDateTo, filterSearch]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '100px' }}>
        <Loader2 className="spin" size={48} color="var(--accent-color)" />
      </div>
    );
  }

  if (!contact) return <div>Contact not found.</div>;

  return (
    <div className="bio-view fade-in">
      {/* ── Top Bar ── */}
      <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button className="btn btn-secondary" onClick={() => navigate('/contacts')} style={{ width: 'auto' }}>
          <ArrowLeft size={18} /> Back to Contacts
        </button>
        <button className="btn btn-secondary" onClick={() => loadData(true)} disabled={syncing} style={{ width: 'auto' }}>
          <RefreshCw size={18} className={syncing ? 'spin' : ''} /> {syncing ? 'Syncing...' : 'Sync Now'}
        </button>
      </div>

      {/* ── Bio Header ── */}
      <div className="bio-header-card integration-card">
        <div style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
          <div className="avatar-large">{(contact.name || 'U').charAt(0)}</div>
          <div style={{ flex: 1 }}>
            <h2>{contact.name}</h2>
            <p style={{ color: 'var(--text-secondary)' }}>{contact.email || 'No email'}</p>
            <div style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary"
                disabled={!contact.email}
                onClick={() => { const s = getSenderEmail(); window.location.href = s ? `mailto:${contact.email}?from=${encodeURIComponent(s)}` : `mailto:${contact.email}`; }}
                style={{ opacity: contact.email ? 1 : 0.3, cursor: contact.email ? 'pointer' : 'not-allowed', padding: '0.6rem 1.25rem', width: 'fit-content', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <Send size={16} /> Send Email
              </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => setIsAddModalOpen(true)}
                  style={{ padding: '0.6rem 1.25rem', width: 'fit-content', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  <Plus size={16} /> Log Interaction
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => setIsReminderModalOpen(true)}
                  style={{ padding: '0.6rem 1.25rem', width: 'fit-content', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem', border: '1px solid var(--accent-color)', color: 'var(--accent-color)' }}
                >
                  <Bell size={16} /> Set Reminder
                </button>
              </div>
            </div>
          </div>
        </div>

      {/* INTERACTION HEATMAP */}
      <div style={{ padding: '0 2.5rem' }}>
        <InteractionHeatmap data={heatmapData} />
      </div>

      {/* ── Timeline View Switcher ── */}
      <div className="timeline-tabs">
        <button
          className={`timeline-tab-btn ${timelineView === 'raw' ? 'active' : ''}`}
          onClick={() => setTimelineView('raw')}
        >
          <Clock size={15} /> Raw Interaction Timeline
        </button>
        <button
          className={`timeline-tab-btn ${timelineView === 'expert' ? 'active' : ''}`}
          onClick={() => setTimelineView('expert')}
        >
          <Sparkles size={15} /> Expert View
        </button>
      </div>

      {/* ── RAW Timeline ── */}
      {timelineView === 'raw' && (
        <div className="timeline-container">
          {interactions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
              <Clock size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
              <p>No interactions logged yet.</p>
            </div>
          ) : (
            <div className="timeline">
              {interactions.slice(0, visibleCount).map((item, idx) => {
                const type = (item.type || item.interaction_type || 'note').toLowerCase();
                const hasAI = item.ai_status === 'enriched' && item.ai_metadata;
                const viewMode = cardViews[item.id || idx] || 'raw';
                return (
                  <div key={item.id || idx} className="timeline-item">
                    <div className={`timeline-icon ${type}`}>
                      {type === 'email' ? <Mail size={16} /> : type === 'meeting' ? <Calendar size={16} /> : <StickyNote size={16} />}
                    </div>
                    <div
                      className="timeline-content"
                      onClick={() => setSelectedInteraction(item)}
                      style={{ cursor: 'pointer' }}
                    >
                      <div className="timeline-date">
                        <span>{new Date(item.date).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                          {item.external_id && <span className="sync-badge">Synced</span>}
                          {hasAI && (
                            <button
                              className={`view-toggle-btn ${viewMode === 'ai' ? 'ai-active' : ''}`}
                              onClick={e => { e.stopPropagation(); toggleCardView(item.id || idx); }}
                              title="Toggle RAW / AI view"
                            >
                              {viewMode === 'ai' ? '✦ AI' : 'RAW'}
                            </button>
                          )}
                          {item.ai_status === 'pending' && (
                            <span className="ai-badge pending"><Loader2 size={10} className="spin" /> Analyzing...</span>
                          )}
                        </div>
                      </div>
                      {viewMode === 'ai' && hasAI ? (
                        <div>
                          <div className="timeline-text" style={{ fontWeight: '600' }}>{item.ai_metadata.summary}</div>
                          {item.ai_metadata.tags?.length > 0 && (
                            <div className="tag-row">
                              {item.ai_metadata.tags.map(t => <span key={t} className="tag-pill">{t}</span>)}
                            </div>
                          )}
                          {item.ai_metadata.entities?.length > 0 && (
                            <div className="entity-row">
                              {item.ai_metadata.entities.map(e => <span key={e} className="entity-pill"><User size={10} />{e}</span>)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <div className="timeline-text" style={{ fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            {item.subject || (item.content?.length > 50 ? item.content.substring(0, 50) + '...' : item.content) || 'No Subject'}
                            {item.messages?.length > 1 && (
                              <span className="sync-badge" style={{ background: 'rgba(52,152,219,0.1)', color: '#3498db', border: 'none' }}>
                                {item.messages.length} messages
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {interactions.length > visibleCount && (
            <div style={{ textAlign: 'center', marginTop: '2rem' }}>
              <button className="btn btn-secondary" onClick={() => setVisibleCount(p => p + 15)} style={{ width: 'auto', padding: '0.6rem 2rem' }}>Show More</button>
            </div>
          )}
        </div>
      )}

      {/* ── EXPERT VIEW ── */}
      {timelineView === 'expert' && (
        <div className="expert-view-layout">
          {/* Premium Sidebar Filters */}
          <div className="expert-sidebar">
            {/* Header */}
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Filter size={13} /> Intelligence Filters
                </h4>
                {(filterTags.length > 0 || filterEntities.length > 0 || filterType || filterDateFrom || filterDateTo || filterSearch) && (
                  <button
                    onClick={() => { setFilterTags([]); setFilterEntities([]); setFilterType(''); setFilterDateFrom(''); setFilterDateTo(''); setFilterSearch(''); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.72rem', color: 'var(--accent-color)', padding: 0, textDecoration: 'underline' }}
                  >
                    Clear all
                  </button>
                )}
              </div>
              {/* Active filters summary strip */}
              {(filterTags.length + filterEntities.length + (filterType ? 1 : 0)) > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.5rem' }}>
                  {filterTags.map(t => (
                    <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '2px 8px', borderRadius: '12px', fontSize: '0.7rem', background: 'rgba(139,92,246,0.2)', color: '#a78bfa', border: '1px solid rgba(139,92,246,0.4)' }}>
                      #{t} <button onClick={() => setFilterTags(p => p.filter(x => x !== t))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0, lineHeight: 1, display: 'flex' }}><X size={9} /></button>
                    </span>
                  ))}
                  {filterEntities.map(e => (
                    <span key={e} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '2px 8px', borderRadius: '12px', fontSize: '0.7rem', background: 'rgba(16,185,129,0.2)', color: '#34d399', border: '1px solid rgba(16,185,129,0.4)' }}>
                      @{e} <button onClick={() => setFilterEntities(p => p.filter(x => x !== e))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0, lineHeight: 1, display: 'flex' }}><X size={9} /></button>
                    </span>
                  ))}
                  {filterType && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', padding: '2px 8px', borderRadius: '12px', fontSize: '0.7rem', background: 'rgba(251,191,36,0.2)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.4)' }}>
                      {filterType} <button onClick={() => setFilterType('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0, lineHeight: 1, display: 'flex' }}><X size={9} /></button>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Search */}
            <div className="filter-group">
              <label style={{ fontSize: '0.72rem', fontWeight: '700', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Search</label>
              <div style={{ position: 'relative' }}>
                <Search size={13} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} />
                <input
                  type="text"
                  value={filterSearch}
                  onChange={e => setFilterSearch(e.target.value)}
                  placeholder="Search summaries..."
                  className="form-control"
                  style={{ paddingLeft: '2.1rem', fontSize: '0.82rem', background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)' }}
                />
              </div>
            </div>

            {/* Type filter */}
            <div className="filter-group">
              <label style={{ fontSize: '0.72rem', fontWeight: '700', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Interaction Type</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.35rem' }}>
                {[['meeting', '📅'], ['call', '📞'], ['email', '📧'], ['note', '📝']].map(([type, icon]) => (
                  <button
                    key={type}
                    onClick={() => setFilterType(prev => prev === type ? '' : type)}
                    style={{
                      padding: '0.45rem 0.5rem', borderRadius: '8px', border: '1px solid',
                      borderColor: filterType === type ? 'rgba(139,92,246,0.6)' : 'rgba(255,255,255,0.08)',
                      background: filterType === type ? 'rgba(139,92,246,0.15)' : 'rgba(255,255,255,0.03)',
                      color: filterType === type ? '#a78bfa' : 'var(--text-secondary)',
                      cursor: 'pointer', fontSize: '0.78rem', fontWeight: filterType === type ? '600' : '400',
                      textTransform: 'capitalize', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '0.3rem'
                    }}
                  >
                    {icon} {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Tag filters */}
            <div className="filter-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <label style={{ fontSize: '0.72rem', fontWeight: '700', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-secondary)', margin: 0 }}>Topics</label>
                {filterTags.length > 0 && <span style={{ fontSize: '0.7rem', color: 'var(--accent-color)' }}>{filterTags.length} active</span>}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {(showMoreTags ? allTags : allTags.slice(0, TAGS_VISIBLE_DEFAULT)).map(t => {
                  const isActive = filterTags.includes(t);
                  const count = interactions.filter(i => i.ai_metadata?.tags?.includes(t)).length;
                  return (
                    <button
                      key={t}
                      onClick={() => setFilterTags(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t])}
                      style={{
                        padding: '3px 10px', borderRadius: '20px', border: '1px solid',
                        borderColor: isActive ? 'rgba(139,92,246,0.7)' : 'rgba(255,255,255,0.1)',
                        background: isActive ? 'rgba(139,92,246,0.2)' : 'rgba(255,255,255,0.04)',
                        color: isActive ? '#a78bfa' : 'var(--text-secondary)',
                        cursor: 'pointer', fontSize: '0.75rem', fontWeight: isActive ? '600' : '400',
                        transition: 'all 0.15s ease', display: 'inline-flex', alignItems: 'center', gap: '0.3rem'
                      }}
                    >
                      {t}
                      <span style={{ fontSize: '0.65rem', opacity: 0.7, background: isActive ? 'rgba(139,92,246,0.3)' : 'rgba(255,255,255,0.1)', borderRadius: '10px', padding: '0 5px', lineHeight: '1.6' }}>{count}</span>
                    </button>
                  );
                })}
                {allTags.length > TAGS_VISIBLE_DEFAULT && (
                  <button
                    onClick={() => setShowMoreTags(p => !p)}
                    style={{ padding: '3px 10px', borderRadius: '20px', border: '1px dashed rgba(255,255,255,0.15)', background: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.72rem', transition: 'all 0.15s ease' }}
                  >
                    {showMoreTags ? `− Less` : `+ ${allTags.length - TAGS_VISIBLE_DEFAULT} more`}
                  </button>
                )}
                {allTags.length === 0 && <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', margin: 0 }}>No AI tags yet</p>}
              </div>
            </div>

            {/* Date range */}
            <div className="filter-group">
              <label style={{ fontSize: '0.72rem', fontWeight: '700', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>Date Range</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.7rem', color: 'var(--text-secondary)', pointerEvents: 'none', fontWeight: 600 }}>FROM</span>
                  <input type="date" value={filterDateFrom} onChange={e => setFilterDateFrom(e.target.value)} className="form-control" style={{ fontSize: '0.82rem', paddingLeft: '3.5rem', background: 'rgba(255,255,255,0.04)', borderColor: filterDateFrom ? 'rgba(139,92,246,0.5)' : 'rgba(255,255,255,0.08)' }} />
                </div>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.7rem', color: 'var(--text-secondary)', pointerEvents: 'none', fontWeight: 600 }}>TO</span>
                  <input type="date" value={filterDateTo} onChange={e => setFilterDateTo(e.target.value)} className="form-control" style={{ fontSize: '0.82rem', paddingLeft: '3.5rem', background: 'rgba(255,255,255,0.04)', borderColor: filterDateTo ? 'rgba(139,92,246,0.5)' : 'rgba(255,255,255,0.08)' }} />
                </div>
              </div>
            </div>

            {/* Results count */}
            <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '0.78rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
              <span style={{ fontWeight: 700, color: 'var(--accent-color)', fontSize: '1.1rem' }}>{expertFiltered.length}</span> result{expertFiltered.length !== 1 ? 's' : ''}
              {(filterTags.length + filterEntities.length + (filterType ? 1 : 0) + (filterSearch ? 1 : 0)) > 0 && (
                <span> of {interactions.length}</span>
              )}
            </div>
          </div>

          {/* Expert Cards */}
          <div className="expert-cards-area">
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              {expertFiltered.length} interaction{expertFiltered.length !== 1 ? 's' : ''} shown
              {filterTags.length > 0 && ` · Tags: ${filterTags.join(', ')}`}
            </p>
            {expertFiltered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                <Sparkles size={40} style={{ opacity: 0.2, marginBottom: '1rem' }} />
                <p>No enriched interactions match your filters.</p>
              </div>
            ) : (
              expertFiltered.slice(0, visibleCount).map((item, idx) => {
                  const hasAI = item.ai_status === 'enriched' && item.ai_metadata;
                  const type = (item.type || 'note').toLowerCase();
                  const hasFollowUp = hasAI && item.ai_metadata?.hasFollowUp;
                  return (
                    <div
                      key={item.id || idx}
                      className="expert-card"
                      style={hasFollowUp ? {
                        borderColor: 'rgba(251,191,36,0.5)',
                        boxShadow: '0 0 0 1px rgba(251,191,36,0.25), 0 4px 20px rgba(251,191,36,0.1)',
                        background: 'rgba(251,191,36,0.04)'
                      } : {}}
                    >
                    <div className="expert-card-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span className={`type-badge ${type}`}>
                          {type === 'email' ? <Mail size={12} /> : type === 'meeting' ? <Calendar size={12} /> : type === 'call' ? <span>📞</span> : <StickyNote size={12} />}
                          {' '}{(item.ai_metadata?.interactionType || type).toUpperCase()}
                        </span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          {new Date(item.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {hasFollowUp && (
                          <span title={item.ai_metadata?.followUpNote || 'Follow-up needed'} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '2px 8px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: 600, background: 'rgba(251,191,36,0.15)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.4)', cursor: 'default' }}>
                            🔔 Follow-up
                          </span>
                        )}
                        {hasAI && <span className="ai-badge enriched"><Sparkles size={10} /> AI Enriched</span>}
                        {item.ai_status === 'pending' && <span className="ai-badge pending"><Loader2 size={10} className="spin" /> Analyzing...</span>}
                        {(!item.ai_status || item.ai_status === 'raw') && <span className="ai-badge raw">RAW</span>}
                      </div>
                    </div>

                    {hasFollowUp && item.ai_metadata?.followUpNote && (
                      <div style={{ fontSize: '0.78rem', color: '#fbbf24', background: 'rgba(251,191,36,0.08)', borderRadius: '6px', padding: '0.4rem 0.75rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        → {item.ai_metadata.followUpNote}
                      </div>
                    )}

                    <div className="expert-card-summary">
                      {hasAI ? item.ai_metadata.summary : (item.subject || item.content?.substring(0, 150) || 'No content')}
                    </div>

                    {hasAI && item.ai_metadata.tags?.length > 0 && (
                      <div className="tag-row">
                        <Tag size={12} style={{ color: 'var(--accent-color)', flexShrink: 0 }} />
                        {item.ai_metadata.tags.map(t => (
                          <button key={t} className={`tag-pill clickable ${filterTags.includes(t) ? 'active-filter' : ''}`} onClick={() => setFilterTags(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t])}>
                            {t}
                          </button>
                        ))}
                      </div>
                    )}

                    {hasAI && item.ai_metadata.entities?.length > 0 && (
                      <div className="entity-row">
                        <User size={12} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                        {item.ai_metadata.entities.map(e => <span key={e} className="entity-pill">{e}</span>)}
                      </div>
                    )}

                    {!hasAI && (
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.5rem', fontStyle: 'italic' }}>
                        {item.ai_status === 'pending' ? 'AI analysis in progress...' : 'AI analysis pending or unavailable for this entry.'}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {expertFiltered.length > visibleCount && (
              <div style={{ textAlign: 'center', marginTop: '2rem' }}>
                <button className="btn btn-secondary" onClick={() => setVisibleCount(p => p + 15)} style={{ width: 'auto', padding: '0.6rem 2rem' }}>Show More</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── LOG INTERACTION MODAL ── */}
      {isAddModalOpen && createPortal(
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '620px', width: '100%', padding: '0', display: 'flex', flexDirection: 'column' }}>
            {/* Modal Header */}
            <div style={{ padding: '2rem 2rem 0', borderBottom: '1px solid var(--border-color)', flexShrink: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.4rem' }}>Log Interaction</h3>
                <button className="btn-close" onClick={closeModal}><X size={20} /></button>
              </div>
              <div className="log-mode-tabs">
                <button className={`log-tab-btn ${logMode === 'quick' ? 'active' : ''}`} onClick={() => setLogMode('quick')}>
                  <StickyNote size={15} /> Quick Log
                </button>
                <button className={`log-tab-btn ${logMode === 'expert' ? 'active' : ''}`} onClick={() => setLogMode('expert')}>
                  <Sparkles size={15} /> Expert Log (AI)
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.75rem 2rem 2rem', overflowY: 'auto', flex: 1 }}>
              {logMode === 'quick' && (
                <form onSubmit={handleQuickLogSave}>
                  <div className="form-group">
                    <label>Type</label>
                    <select className="form-control" value={quickForm.type} onChange={e => setQuickForm({ ...quickForm, type: e.target.value })}>
                      <option value="meeting">Meeting</option>
                      <option value="note">Note / Remark</option>
                      <option value="call">Call</option>
                      <option value="email">Email</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Date & Time</label>
                    <input type="datetime-local" className="form-control" value={quickForm.date} onChange={e => setQuickForm({ ...quickForm, date: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>Subject / Title</label>
                    <input type="text" className="form-control" placeholder="e.g., Q1 Strategy Sync" value={quickForm.subject} onChange={e => setQuickForm({ ...quickForm, subject: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Note / Description</label>
                    <textarea className="form-control" rows="4" required value={quickForm.content} onChange={e => setQuickForm({ ...quickForm, content: e.target.value })} placeholder="What was discussed?" />
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
                    <button type="button" className="btn btn-secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</button>
                    <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={syncing}>
                      {syncing ? <><Loader2 size={16} className="spin" /> Saving...</> : 'Save Interaction'}
                    </button>
                  </div>
                </form>
              )}

              {logMode === 'expert' && (
                <div>
                  {!expertAnalyzed ? (
                    <div>
                      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>Thought Dump</label>
                      <textarea
                        className="form-control" rows="7" value={expertRawText}
                        onChange={e => setExpertRawText(e.target.value)}
                        placeholder={`Describe what happened with ${contact.name}...`}
                        style={{ fontFamily: 'inherit', fontSize: '0.95rem', lineHeight: '1.6', resize: 'vertical' }}
                        autoFocus
                      />
                      {expertError && <p style={{ color: 'var(--danger-color)', marginTop: '0.5rem', fontSize: '0.85rem' }}>{expertError}</p>}
                      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
                        <button type="button" className="btn btn-secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</button>
                        <button type="button" className="btn btn-primary" onClick={handleAnalyze} disabled={expertAnalyzing || !expertRawText.trim()} style={{ flex: 2 }}>
                          {expertAnalyzing ? <><Loader2 size={16} className="spin" /> Analyzing...</> : <><Sparkles size={16} /> Analyze with AI</>}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                       <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                        <h4 style={{ margin: 0, color: 'var(--accent-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Sparkles size={16} /> AI Review
                        </h4>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          {expertPrevAnalyzed && (
                            <button
                              className="btn btn-secondary"
                              onClick={() => {
                                const current = { ...expertAnalyzed };
                                setExpertAnalyzed(expertPrevAnalyzed);
                                setExpertPrevAnalyzed(current);
                              }}
                              style={{ fontSize: '0.78rem', padding: '0.4rem 0.75rem', width: 'auto' }}
                              title="Switch to previous analysis"
                            >
                              ↩ Prev
                            </button>
                          )}
                          <button 
                            className="btn btn-secondary" 
                            onClick={() => setExpertAnalyzed(null)} 
                            style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem', width: 'auto' }}
                          >
                            ← Back
                          </button>
                        </div>
                      </div>

                      <div className="form-group">
                        <label>Summary</label>
                        <textarea className="form-control" rows="3" value={expertAnalyzed.summary} onChange={e => setExpertAnalyzed(p => ({ ...p, summary: e.target.value }))} />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label>Type</label>
                          <select className="form-control" value={expertAnalyzed.interactionType} onChange={e => setExpertAnalyzed(p => ({ ...p, interactionType: e.target.value }))}>
                            <option value="meeting">Meeting</option>
                            <option value="note">Note</option>
                            <option value="call">Call</option>
                            <option value="email">Email</option>
                          </select>
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label>Date</label>
                          <input type="datetime-local" className="form-control" value={expertAnalyzed.date} onChange={e => setExpertAnalyzed(p => ({ ...p, date: e.target.value }))} />
                        </div>
                      </div>

                      <div className="form-group">
                        <label>Tags</label>
                        <div className="tag-editor">
                          {expertAnalyzed.tags.map(t => (
                            <span key={t} className="tag-pill editable">
                              {t}
                              <button onClick={() => setExpertAnalyzed(p => ({ ...p, tags: p.tags.filter(x => x !== t) }))} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0 0 0 4px', color: 'inherit' }}><X size={11} /></button>
                            </span>
                          ))}
                          <input type="text" value={expertNewTag} onChange={e => setExpertNewTag(e.target.value)} onKeyDown={e => {
                            if (e.key === 'Enter' && expertNewTag.trim()) {
                              if (!expertAnalyzed.tags.includes(expertNewTag.trim())) setExpertAnalyzed(p => ({ ...p, tags: [...p.tags, expertNewTag.trim()] }));
                              setExpertNewTag('');
                            }
                          }} placeholder="New tag..." className="tag-input" />
                        </div>
                      </div>

                      <div className="form-group">
                        <label>Entities</label>
                        <div className="tag-editor">
                          {(expertAnalyzed.entities || []).map(e => (
                            <span key={e} className="entity-pill editable">
                              <User size={11} /> {e}
                              <button onClick={() => setExpertAnalyzed(p => ({ ...p, entities: p.entities.filter(x => x !== e) }))} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0 0 0 4px', color: 'inherit' }}><X size={10} /></button>
                            </span>
                          ))}
                          <input type="text" value={expertNewEntity} onChange={e => setExpertNewEntity(e.target.value)} onKeyDown={e => {
                            if (e.key === 'Enter' && expertNewEntity.trim()) {
                              if (!expertAnalyzed.entities.includes(expertNewEntity.trim())) setExpertAnalyzed(p => ({ ...p, entities: [...p.entities, expertNewEntity.trim()] }));
                              setExpertNewEntity('');
                            }
                          }} placeholder="New entity..." className="tag-input" />
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem' }}>
                        <button type="button" className="btn btn-secondary" onClick={closeModal} style={{ flex: 1 }}>Cancel</button>
                        <button type="button" className="btn btn-primary" onClick={handleExpertSave} style={{ flex: 2 }} disabled={syncing}>Save Interaction</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── SET REMINDER MODAL ── */}
      {isReminderModalOpen && createPortal(
        <div className="modal-overlay" onClick={() => setIsReminderModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px', width: '100%', padding: '0' }}>
            <div style={{ padding: '2rem 2rem 1.5rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <Bell size={20} color="var(--accent-color)" /> Set Future Reminder
              </h3>
              <button className="btn-close" onClick={() => setIsReminderModalOpen(false)}><X size={20} /></button>
            </div>
            
            <div style={{ padding: '2rem' }}>
              <form onSubmit={handleReminderSave}>
                <div className="form-group">
                  <label>Reminder Date & Time</label>
                  <input 
                    type="datetime-local" 
                    className="form-control" 
                    value={reminderForm.date} 
                    onChange={e => setReminderForm({ ...reminderForm, date: e.target.value })} 
                    required 
                    min={getLocalISOString()}
                  />
                </div>
                <div className="form-group">
                  <label>Description / Task</label>
                  <textarea 
                    className="form-control" 
                    rows="4" 
                    required 
                    value={reminderForm.content} 
                    onChange={e => setReminderForm({ ...reminderForm, content: e.target.value })} 
                    placeholder="e.g., Follow up on the proposal sent today"
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setIsReminderModalOpen(false)} style={{ flex: 1 }}>Cancel</button>
                  <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={syncing}>
                    {syncing ? <><Loader2 size={16} className="spin" /> Setting...</> : 'Set Reminder'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── DETAIL MODAL ── */}
      {selectedInteraction && createPortal(
        <div className="detail-modal-overlay" onClick={() => setSelectedInteraction(null)}>
          <div className="modal-content detail-modal" onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: '850px' }}>
            <div className="detail-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ flex: 1, paddingRight: '2rem' }}>
                  <span className="interaction-type-pill">
                    {(selectedInteraction.type || selectedInteraction.interaction_type || 'Note').toUpperCase()}
                  </span>
                  {selectedInteraction.ai_status === 'enriched' && selectedInteraction.ai_metadata && (
                    <div style={{ marginBottom: '0.5rem' }}>
                      <span className="ai-badge enriched" style={{ fontSize: '0.75rem' }}><Sparkles size={11} /> AI Enriched</span>
                    </div>
                  )}
                  <h2 className="detail-subject">
                    {(selectedInteraction.ai_metadata?.summary || selectedInteraction.subject || 'Interaction Details')}
                  </h2>
                </div>
                <button className="btn-close" onClick={() => setSelectedInteraction(null)}>
                  <X size={24} />
                </button>
              </div>
            </div>
            <div className="detail-body">
              {/* Tags in detail view */}
              {selectedInteraction.ai_metadata?.tags?.length > 0 && (
                <div className="tag-row" style={{ marginBottom: '1rem' }}>
                  <Tag size={14} style={{ color: 'var(--accent-color)' }} />
                  {selectedInteraction.ai_metadata.tags.map(t => <span key={t} className="tag-pill">{t}</span>)}
                </div>
              )}
              {selectedInteraction.ai_metadata?.entities?.length > 0 && (
                <div className="entity-row" style={{ marginBottom: '1rem' }}>
                  <User size={14} style={{ color: 'var(--text-secondary)' }} />
                  {selectedInteraction.ai_metadata.entities.map(e => <span key={e} className="entity-pill">{e}</span>)}
                </div>
              )}
              <div className="thread-container">
                {(selectedInteraction.messages || [selectedInteraction]).map((msg, idx) => (
                  <div key={msg.id || idx} className="thread-item">
                    <div className="thread-meta">
                      <span className="thread-label">{idx === 0 ? 'Original Message' : 'Reply'}</span>
                      <span className="thread-date"><Clock size={12} /> {new Date(msg.date).toLocaleString()}</span>
                    </div>
                    <div className="thread-content">{msg.content}</div>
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

      <BioViewStyles />
    </div>
  );
}

function BioViewStyles() {
  return (
    <style>{`
      /* ── Timeline Tabs ── */
      .timeline-tabs {
        display: flex;
        gap: 0;
        border-bottom: 2px solid var(--border-color);
        margin-top: 2.5rem;
        margin-bottom: 0;
      }
      .timeline-tab-btn {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.75rem 1.5rem;
        background: none;
        border: none;
        border-bottom: 3px solid transparent;
        margin-bottom: -2px;
        cursor: pointer;
        font-size: 0.9rem;
        color: var(--text-secondary);
        transition: all 0.2s;
        font-weight: 500;
      }
      .timeline-tab-btn:hover { color: var(--text-primary); }
      .timeline-tab-btn.active { color: var(--accent-color); border-bottom-color: var(--accent-color); }

      /* ── Log Mode Tabs ── */
      .log-mode-tabs { display: flex; gap: 0; margin-bottom: -1px; }
      .log-tab-btn {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.6rem 1.25rem;
        background: none;
        border: 1px solid transparent;
        border-bottom: none;
        border-radius: 8px 8px 0 0;
        cursor: pointer;
        font-size: 0.88rem;
        color: var(--text-secondary);
        transition: all 0.2s;
      }
      .log-tab-btn:hover { color: var(--text-primary); background: rgba(255,255,255,0.03); }
      .log-tab-btn.active {
        color: var(--accent-color);
        background: var(--surface-color);
        border-color: var(--border-color);
        font-weight: 600;
      }

      /* ── Timeline Container ── */
      .timeline-container { padding-top: 2rem; }
      .timeline { position: relative; padding-left: 2rem; border-left: 2px solid var(--border-color); margin-top: 1.5rem; }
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
        transform: translateX(4px); border-color: var(--accent-color);
        box-shadow: var(--shadow-sm);
      }
      .timeline-date {
        font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 0.5rem;
        display: flex; justify-content: space-between; align-items: center;
      }
      .timeline-text { font-size: 1rem; line-height: 1.5; color: var(--text-primary); }
      .sync-badge {
        background: rgba(99,102,241,0.1); color: var(--accent-color);
        padding: 2px 8px; border-radius: 10px; font-size: 0.7rem; font-weight: bold;
      }

      /* ── RAW/AI Toggle ── */
      .view-toggle-btn {
        font-size: 0.68rem; font-weight: 700; padding: 2px 8px;
        border-radius: 8px; border: 1px solid var(--border-color);
        background: var(--bg-color); cursor: pointer; color: var(--text-secondary);
        transition: all 0.2s;
      }
      .view-toggle-btn.ai-active {
        background: rgba(99,102,241,0.15); color: var(--accent-color);
        border-color: var(--accent-color);
      }
      .view-toggle-btn:hover { border-color: var(--accent-color); color: var(--accent-color); }

      /* ── AI Badges ── */
      .ai-badge {
        display: inline-flex; align-items: center; gap: 0.3rem;
        padding: 2px 8px; border-radius: 10px; font-size: 0.7rem; font-weight: 600;
      }
      .ai-badge.enriched { background: rgba(99,102,241,0.1); color: var(--accent-color); }
      .ai-badge.pending { background: rgba(234,179,8,0.1); color: #ca8a04; }
      .ai-badge.raw { background: rgba(255,255,255,0.06); color: var(--text-secondary); }

      /* ── Tags & Entities ── */
      .tag-row { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.6rem; align-items: center; }
      .entity-row { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.4rem; align-items: center; }
      .tag-pill {
        display: inline-flex; align-items: center;
        padding: 3px 10px; border-radius: 20px; font-size: 0.76rem; font-weight: 600;
        background: rgba(99,102,241,0.12); color: var(--accent-color);
        border: 1px solid rgba(99,102,241,0.25);
      }
      .tag-pill.editable { gap: 0.3rem; }
      .tag-pill.clickable { cursor: pointer; transition: all 0.15s; }
      .tag-pill.clickable:hover { background: rgba(99,102,241,0.25); }
      .tag-pill.active-filter { background: var(--accent-color); color: white; }
      .entity-pill {
        display: inline-flex; align-items: center; gap: 0.3rem;
        padding: 3px 10px; border-radius: 20px; font-size: 0.76rem;
        background: rgba(255,255,255,0.06); color: var(--text-secondary);
        border: 1px solid var(--border-color);
      }
      .entity-pill.editable { gap: 0.3rem; }
      .type-badge {
        display: inline-flex; align-items: center; gap: 0.3rem;
        padding: 3px 10px; border-radius: 20px; font-size: 0.73rem; font-weight: 700;
        background: rgba(99,102,241,0.1); color: var(--accent-color); letter-spacing: 0.03em;
      }

      /* ── Tag Editor ── */
      .tag-editor {
        display: flex; flex-wrap: wrap; gap: 0.4rem;
        padding: 0.6rem; border-radius: 8px;
        border: 1px solid var(--border-color); background: var(--bg-color);
        min-height: 44px;
      }
      .tag-input {
        border: none; background: none; outline: none;
        font-size: 0.85rem; color: var(--text-primary);
        min-width: 120px; flex: 1;
      }

      /* ── Expert View Layout ── */
      .expert-view-layout {
        display: grid;
        grid-template-columns: 240px 1fr;
        gap: 1.5rem;
        margin-top: 2rem;
        align-items: start;
      }
      @media (max-width: 768px) {
        .expert-view-layout { grid-template-columns: 1fr; }
      }
      .expert-sidebar {
        background: var(--surface-color); border: 1px solid var(--border-color);
        border-radius: 16px; padding: 1.5rem;
        position: sticky; top: 1rem;
      }
      .filter-group { margin-bottom: 1.25rem; }
      .filter-group label { font-size: 0.8rem; font-weight: 600; color: var(--text-secondary); display: block; margin-bottom: 0.4rem; text-transform: uppercase; letter-spacing: 0.05em; }
      .filter-tags-grid { display: flex; flex-wrap: wrap; gap: 0.4rem; }
      .filter-tag-btn {
        padding: 3px 10px; border-radius: 20px; font-size: 0.76rem;
        border: 1px solid var(--border-color); background: var(--bg-color);
        cursor: pointer; color: var(--text-secondary); transition: all 0.15s;
      }
      .filter-tag-btn:hover { border-color: var(--accent-color); color: var(--accent-color); }
      .filter-tag-btn.selected { background: rgba(99,102,241,0.15); color: var(--accent-color); border-color: var(--accent-color); }
      
      /* ── Heatmap Redesign ── */
      .heatmap-card {
        background: var(--surface-color); border: 1px solid var(--border-color);
        border-radius: 16px; padding: 1.5rem; margin-top: 1rem; margin-bottom: 2rem;
        box-shadow: var(--shadow-sm); width: 100%; box-sizing: border-box;
      }
      .heatmap-header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 1rem; }
      .heatmap-title { font-size: 0.8rem; font-weight: 700; color: var(--text-primary); text-transform: uppercase; letter-spacing: 0.05em; display: flex; alignItems: center; gap: 0.5rem; }
      .heatmap-subtitle { font-size: 0.75rem; color: var(--text-secondary); }
      
      .heatmap-scroll-area { overflow-x: auto; padding-bottom: 0.5rem; }
      .heatmap-grid-container { display: flex; flex-direction: column; gap: 6px; width: 100%; }
      .heatmap-month-labels { 
        display: grid; 
        grid-template-columns: 35px repeat(53, 1fr); 
        gap: 4px;
        font-size: 0.65rem; 
        color: var(--text-secondary); 
        height: 15px; 
        line-height: 15px;
      }
      .day-label { font-size: 0.65rem; color: var(--text-secondary); }
      
      .heatmap-cell {
        border-radius: 2px;
        background: rgba(255,255,255,0.04); transition: all 0.2s;
      }
      .heatmap-cell.level-1 { background: rgba(99,102,241,0.3); }
      .heatmap-cell.level-2 { background: rgba(99,102,241,0.6); }
      .heatmap-cell.level-3 { background: var(--accent-color); }
      .heatmap-cell.placeholder { opacity: 0; pointer-events: none; }
      
      .heatmap-footer { display: flex; justify-content: flex-end; margin-top: 1rem; }
      .heatmap-legend { display: flex; align-items: center; gap: 0.4rem; font-size: 0.65rem; color: var(--text-secondary); }

      /* ── Expert Cards ── */
      .expert-cards-area { display: flex; flex-direction: column; gap: 1rem; padding-top: 0; }
      .expert-card {
        background: var(--surface-color); border: 1px solid var(--border-color);
        border-radius: 16px; padding: 1.5rem;
        transition: all 0.2s;
      }
      .expert-card:hover { border-color: rgba(99,102,241,0.4); box-shadow: 0 4px 20px rgba(0,0,0,0.15); }
      .expert-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
      .expert-card-summary { font-size: 1rem; line-height: 1.6; color: var(--text-primary); margin-bottom: 0.75rem; font-weight: 500; }

      /* ── Modal Styles ── */
      .detail-modal-overlay {
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(13,17,23,0.9); backdrop-filter: blur(12px);
        display: flex; align-items: center; justify-content: center;
        z-index: 99999; padding: 1.5rem; overflow-y: hidden;
        animation: modalFadeIn 0.2s ease-out;
      }
      .modal-overlay {
        position: fixed; top: 0; left: 0; right: 0; bottom: 0;
        background: rgba(13,17,23,0.85); backdrop-filter: blur(10px);
        display: flex; align-items: center; justify-content: center;
        z-index: 10000; padding: 1.5rem;
        animation: modalFadeIn 0.2s ease-out;
      }
      @keyframes modalFadeIn { from { opacity: 0; } to { opacity: 1; } }
      .modal-content {
        background: var(--surface-color); border: 1px solid var(--border-color);
        border-radius: 24px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5);
        width: 100%; max-width: 600px; position: relative; 
        max-height: 90vh; overflow-y: auto;
      }
      .detail-modal { max-width: 850px; display: flex; flex-direction: column; margin-bottom: 2rem; }
      .detail-header { padding: 2.5rem 2.5rem 1.5rem; border-bottom: 1px solid var(--border-color); }
      .interaction-type-pill {
        display: inline-block; padding: 4px 12px; border-radius: 20px;
        background: rgba(99,102,241,0.1); color: var(--accent-color);
        font-size: 0.75rem; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 1rem;
      }
      .detail-subject { margin: 0; font-size: 1.75rem; line-height: 1.3; color: var(--text-primary); }
      .detail-body { padding: 2rem 2.5rem; }
      .thread-container { display: flex; flex-direction: column; gap: 1.5rem; }
      .thread-item { background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: 12px; padding: 1.5rem; border-left: 4px solid var(--accent-color); }
      .thread-meta { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; font-size: 0.85rem; color: var(--text-secondary); }
      .thread-label { font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--accent-color); }
      .thread-date { display: flex; align-items: center; gap: 0.25rem; }
      .thread-content { font-size: 0.95rem; line-height: 1.7; color: var(--text-primary); white-space: pre-wrap; word-break: break-word; }
      .detail-footer { padding: 1.5rem 2.5rem; border-top: 1px solid var(--border-color); font-size: 0.85rem; color: var(--text-secondary); display: flex; align-items: center; gap: 0.5rem; }
      .btn-close { background: none; border: none; color: var(--text-secondary); cursor: pointer; padding: 0.5rem; border-radius: 50%; transition: all 0.2s; display: flex; align-items: center; justify-content: center; }
      .btn-close:hover { background: rgba(255,255,255,0.05); color: var(--text-primary); }
      .bio-header-card { padding: 2rem; margin-bottom: 2rem; }
      .avatar-large { width: 80px; height: 80px; border-radius: 50%; background: var(--accent-gradient); display: flex; align-items: center; justify-content: center; font-size: 2.5rem; color: white; font-weight: bold; }
    `}</style>
  );
}
