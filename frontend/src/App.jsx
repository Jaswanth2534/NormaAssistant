import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './supabaseClient';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import { ThemeProvider } from './context/ThemeContext';

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSession(session);

      // On page reload after OAuth redirect, pick up which provider was being linked
      if ((event === 'SIGNED_IN') && session?.provider_token) {
        const linkingProvider = localStorage.getItem('linking_provider');
        
        if (linkingProvider) {
          localStorage.removeItem('linking_provider'); // consume the marker
          
          const isGoogle = linkingProvider === 'google';
          const isAzure = ['azure', 'microsoft', 'azuread'].includes(linkingProvider);
          
          console.log(`[OAuth Capture] Saving ${linkingProvider} token (refresh_len: ${session.provider_refresh_token?.length || 0})`);
          
          try {
            const res = await fetch('http://localhost:5000/api/users/sync-tokens', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                supabase_id: session.user.id,
                google_token: isGoogle ? session.provider_token : null,
                google_refresh_token: isGoogle ? session.provider_refresh_token : null,
                outlook_token: isAzure ? session.provider_token : null,
                outlook_refresh_token: isAzure ? session.provider_refresh_token : null,
              }),
            });
            const result = await res.json();
            console.log(`[OAuth Capture] Done! g_refresh_len=${result.user?.google_refresh_token?.length||0}, o_refresh_len=${result.user?.outlook_refresh_token?.length||0}`);
          } catch (e) {
            console.error('[OAuth Capture] Failed:', e);
          }
        }
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: 'white' }}>Loading...</div>;
  }

  return (
    <ThemeProvider>
      <Router>
        <Routes>
          <Route 
            path="/" 
            element={!session ? <Auth /> : <Navigate to="/dashboard" />} 
          />
          <Route 
            path="/dashboard" 
            element={session ? <Dashboard session={session} /> : <Navigate to="/" />} 
          />
          <Route 
            path="/settings" 
            element={session ? <Dashboard session={session} /> : <Navigate to="/" />} 
          />
          <Route 
            path="/contacts" 
            element={session ? <Dashboard session={session} /> : <Navigate to="/" />} 
          />
          <Route 
            path="/chatbot" 
            element={session ? <Dashboard session={session} /> : <Navigate to="/" />} 
          />
          <Route 
            path="/dashboard/bio/:contactId" 
            element={session ? <Dashboard session={session} /> : <Navigate to="/" />} 
          />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}

export default App;
