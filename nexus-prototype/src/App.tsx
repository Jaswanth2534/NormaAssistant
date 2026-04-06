import { useState } from 'react';
import { Auth } from './components/Auth';
import { Contacts } from './components/Contacts';
import { LogOut, BookUser, Home, Settings } from 'lucide-react';
import './App.css';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="app-container">
        <Auth onLogin={() => setIsAuthenticated(true)} />
      </div>
    );
  }

  return (
    <div className="app-container" style={{ background: 'radial-gradient(circle at top left, #1e293bd0, var(--bg-color))' }}>
      {/* Sidebar sidebar */}
      <div style={{ 
        width: '260px', 
        borderRight: '1px solid var(--border-color)',
        padding: '24px 16px',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(15, 23, 42, 0.4)'
      }}>
        <div className="flex items-center gap-3 mb-10 px-4">
          <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'var(--accent-color)' }} />
          <span style={{ fontSize: '1.25rem', fontWeight: 700, letterSpacing: '-0.5px' }}>Nexus</span>
        </div>

        <nav className="flex flex-col gap-2 flex-1">
          <button className="flex items-center gap-3" style={{ padding: '12px 16px', borderRadius: '8px', color: 'var(--text-secondary)', background: 'transparent' }}>
            <Home size={20} />
            <span style={{ fontWeight: 500 }}>Dashboard</span>
          </button>
          
          <button className="flex items-center gap-3" style={{ padding: '12px 16px', borderRadius: '8px', background: 'rgba(59, 130, 246, 0.1)', color: 'var(--text-primary)' }}>
            <BookUser size={20} color="var(--accent-color)"/>
            <span style={{ fontWeight: 500 }}>Contacts</span>
          </button>
          
          <button className="flex items-center gap-3" style={{ padding: '12px 16px', borderRadius: '8px', color: 'var(--text-secondary)', background: 'transparent' }}>
            <Settings size={20} />
            <span style={{ fontWeight: 500 }}>Settings</span>
          </button>
        </nav>

        <button 
          onClick={() => setIsAuthenticated(false)}
          className="flex items-center gap-3" 
          style={{ padding: '12px 16px', borderRadius: '8px', color: 'var(--text-secondary)', background: 'transparent', marginTop: 'auto' }}
        >
          <LogOut size={20} />
          <span style={{ fontWeight: 500 }}>Sign Out</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Contacts />
      </div>
    </div>
  );
}

export default App;
