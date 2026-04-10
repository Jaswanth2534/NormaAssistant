import React, { useState, useRef } from 'react';
import ReactDOM from 'react-dom';
import { X, Upload, FileText, Check, AlertCircle, Loader2, Table } from 'lucide-react';
import Papa from 'papaparse';

export default function CSVImportModal({ isOpen, onClose, onImport, userId }) {
  const [file, setFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [headers, setHeaders] = useState([]);
  const [previewData, setPreviewData] = useState([]);
  const [mapping, setMapping] = useState({
    name: '',
    email: '',
    phone: '',
    company: ''
  });
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.type === 'text/csv' || selectedFile.name.endsWith('.csv')) {
      setFile(selectedFile);
      parseCSV(selectedFile);
    } else {
      setError('Please select a valid CSV file');
    }
  };

  const parseCSV = (file) => {
    setParsing(true);
    setError(null);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      preview: 5,
      complete: (results) => {
        setParsing(false);
        if (results.data && results.data.length > 0) {
          const foundHeaders = Object.keys(results.data[0]);
          setHeaders(foundHeaders);
          setPreviewData(results.data);
          
          // Auto-mapping attempt
          const newMapping = { ...mapping };
          foundHeaders.forEach(h => {
            const lowH = h.toLowerCase();
            if (lowH.includes('name') && !newMapping.name) newMapping.name = h;
            if (lowH.includes('email') && !newMapping.email) newMapping.email = h;
            if ((lowH.includes('phone') || lowH.includes('mobile')) && !newMapping.phone) newMapping.phone = h;
            if ((lowH.includes('company') || lowH.includes('org')) && !newMapping.company) newMapping.company = h;
          });
          setMapping(newMapping);
        } else {
          setError('CSV file appears to be empty or invalid');
        }
      },
      error: (err) => {
        setParsing(false);
        setError('Failed to parse CSV: ' + err.message);
      }
    });
  };

  const handleImport = () => {
    if (!mapping.name && !mapping.email) {
      setError('Please map at least Name or Email field');
      return;
    }

    setImporting(true);
    setError(null);

    // Full parse for all data
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const contactsToImport = results.data.map(row => ({
            name: row[mapping.name] || '',
            email: row[mapping.email] || null,
            phone: row[mapping.phone] || '',
            company: row[mapping.company] || '',
            source: 'csv'
          })).filter(c => c.name || c.email);

          await onImport(contactsToImport);
          setImporting(false);
          onClose();
        } catch (err) {
          setImporting(false);
          setError('Import failed: ' + err.message);
        }
      }
    });
  };

  const modalBody = (
    <div className="modal-overlay" style={{ background: 'rgba(0, 0, 0, 0.7)', backdropFilter: 'blur(8px)' }}>
      <div className="modal-content fade-in" style={{ maxWidth: '700px', width: '90%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="action-card-icon" style={{ background: 'rgba(13, 110, 253, 0.1)', color: 'var(--accent-color)', width: '32px', height: '32px' }}>
              <Upload size={18} />
            </div>
            <h2 style={{ fontSize: '1.2rem', color: 'var(--text-primary)' }}>Import from CSV</h2>
          </div>
          <button onClick={onClose} className="modal-close-btn">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body" style={{ overflowY: 'auto', padding: '1.5rem' }}>
          {error && (
            <div className="alert alert-error" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={18} /> {error}
            </div>
          )}

          {!file ? (
            <div 
              className="csv-dropzone"
              onClick={() => fileInputRef.current.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const droppedFile = e.dataTransfer.files[0];
                if (droppedFile && droppedFile.name.endsWith('.csv')) {
                  setFile(droppedFile);
                  parseCSV(droppedFile);
                }
              }}
            >
              <Upload size={40} style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }} />
              <h3>Choose a CSV file</h3>
              <p>or drag and drop here</p>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept=".csv" 
                style={{ display: 'none' }} 
              />
            </div>
          ) : (
            <div className="csv-config">
              <div className="csv-file-info">
                <FileText size={20} />
                <span>{file.name}</span>
                <button onClick={() => setFile(null)} className="btn-text">Change</button>
              </div>

              {parsing ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                  <Loader2 size={32} className="spin" />
                  <p>Parsing spreadsheet...</p>
                </div>
              ) : (
                <>
                  <div className="mapping-section">
                    <h4 style={{ marginBottom: '1rem', fontSize: '1rem' }}>Map Column Headers</h4>
                    <div className="grid-2">
                      <div className="form-group">
                        <label>Name Field</label>
                        <select 
                          className="form-control" 
                          value={mapping.name}
                          onChange={(e) => setMapping({...mapping, name: e.target.value})}
                        >
                          <option value="">-- Skip --</option>
                          {headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Email Field</label>
                        <select 
                          className="form-control" 
                          value={mapping.email}
                          onChange={(e) => setMapping({...mapping, email: e.target.value})}
                        >
                          <option value="">-- Skip --</option>
                          {headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Phone Field</label>
                        <select 
                          className="form-control" 
                          value={mapping.phone}
                          onChange={(e) => setMapping({...mapping, phone: e.target.value})}
                        >
                          <option value="">-- Skip --</option>
                          {headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Company Field</label>
                        <select 
                          className="form-control" 
                          value={mapping.company}
                          onChange={(e) => setMapping({...mapping, company: e.target.value})}
                        >
                          <option value="">-- Skip --</option>
                          {headers.map(h => <option key={h} value={h}>{h}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="preview-section" style={{ marginTop: '2rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                      <Table size={18} />
                      <h4 style={{ fontSize: '1rem' }}>Data Preview (First 5 rows)</h4>
                    </div>
                    <div className="table-responsive" style={{ border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                      <table className="preview-table">
                        <thead>
                          <tr>
                            {Object.values(mapping).filter(v => v).map(m => <th key={m}>{m}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {previewData.slice(0, 5).map((row, i) => (
                            <tr key={i}>
                              {Object.values(mapping).filter(v => v).map(m => <td key={m}>{row[m]}</td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ padding: '1.5rem', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
          <button onClick={onClose} className="btn btn-secondary">Cancel</button>
          <button 
            onClick={handleImport} 
            className="btn btn-primary"
            disabled={!file || parsing || importing || (!mapping.name && !mapping.email)}
          >
            {importing ? (
              <><Loader2 size={18} className="spin" /> Importing...</>
            ) : (
              <><Check size={18} /> Finalize Import</>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return ReactDOM.createPortal(modalBody, document.body);
}
