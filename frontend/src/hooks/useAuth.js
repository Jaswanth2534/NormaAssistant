import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { authStrategyFactory } from '../utils/AuthStrategies';

/**
 * useAuth hook (Pattern: Controller / Pure Fabrication)
 * Centralizes authentication and identity management logic.
 */
export function useAuth(session) {
  const [loading, setLoading] = useState({});
  const [identities, setIdentities] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (session) {
      fetchIdentities();
      
      const { data: authListener } = supabase.auth.onAuthStateChange(() => {
        fetchIdentities();
      });
      
      return () => {
        authListener?.subscription?.unsubscribe();
      };
    }
  }, [session]);

  const fetchIdentities = async () => {
    const { data } = await supabase.auth.getUser();
    if (data?.user) {
      if (data.user.identities) {
        setIdentities(data.user.identities);
      }
      
      // Auto-upsert to ensure user exists in local DB for foreign keys
      await upsertUserToDB(data.user);
      
      // Check if session has a fresh provider_token to sync
      const currentSession = (await supabase.auth.getSession()).data.session;
      if (currentSession?.provider_token) {
        await syncTokensToBackend(currentSession);
      }
    }
  };

  const syncTokensToBackend = async (sessionData) => {
    // Determine the actual OAuth provider from identities
    const identities = sessionData.user.identities || [];
    const googleIdentity = identities.find(id => id.provider === 'google');
    const azureIdentity = identities.find(id => ['azure', 'microsoft', 'azuread'].includes(id.provider));

    console.log('Sync check:', { 
      has_google: !!googleIdentity, 
      has_azure: !!azureIdentity,
      has_token: !!sessionData.provider_token 
    });

    if (!sessionData.provider_token) return;

    // Send both if token exists (one will be null, backend handles COALESCE)
    // Actually better to send the one that was just linked
    // Since we don't know for sure, we can send to both columns if the identity exists
    // and the session just gave us a token.
    const payload = {
      supabase_id: sessionData.user.id,
      google_token: googleIdentity ? sessionData.provider_token : null,
      outlook_token: azureIdentity ? sessionData.provider_token : null,
    };

    const targetProvider = googleIdentity ? 'google' : azureIdentity ? 'azure' : 'unknown';

    try {
      console.log(`Sending token sync request for ${targetProvider}...`);
      const res = await fetch('http://localhost:5000/api/users/sync-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        console.log(`Successfully synced ${targetProvider} token to backend`);
      } else {
        const errData = await res.json();
        console.error('Backend token sync rejected:', errData);
      }
    } catch (err) {
      console.error('Backend token sync request failed:', err);
    }
  };

  const upsertUserToDB = async (user, displayName) => {
    try {
      await fetch('http://localhost:5000/api/users/upsert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supabase_id: user.id,
          email: user.email,
          name: displayName || user.user_metadata?.full_name || null,
        }),
      });
    } catch (err) {
      console.warn('User upsert to DB failed:', err);
    }
  };

  const handleSignIn = async (email, password) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await upsertUserToDB(data.user);
    } catch (error) {
      setErrorMsg(error.message);
      throw error;
    }
  };

  const handleSignUp = async (email, password, name, policyAccepted) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      if (!policyAccepted) throw new Error('You must accept the privacy policy');
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } }
      });
      
      if (error) throw error;
      if (data.user) await upsertUserToDB(data.user, name);
      setSuccessMsg('Check your email for the confirmation link!');
    } catch (error) {
      setErrorMsg(error.message);
      throw error;
    }
  };

  const handleLinkIdentity = async (provider) => {
    setLoading(prev => ({ ...prev, [provider]: true }));
    try {
      const strategy = authStrategyFactory.getStrategy(provider);
      const { error } = await supabase.auth.linkIdentity({
        provider,
        options: strategy.getOptions()
      });
      if (error) throw error;
    } catch (error) {
      alert(`Error linking ${provider}: ${error.message}`);
    } finally {
      setLoading(prev => ({ ...prev, [provider]: false }));
    }
  };

  const handleUnlinkIdentity = async (provider) => {
    setLoading(prev => ({ ...prev, [provider]: true }));
    try {
      const identity = identities.find(id => id.provider === provider);
      if (!identity) return;

      const { error } = await supabase.auth.unlinkIdentity(identity);
      if (error) throw error;
      
      try {
        await fetch('http://localhost:5000/api/sync/remove', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ provider })
        });
      } catch (err) {
        console.warn('Backend sync removal failed:', err);
      }

      await fetchIdentities();
    } catch (error) {
      alert(`Error unlinking ${provider}: ${error.message}`);
    } finally {
      setLoading(prev => ({ ...prev, [provider]: false }));
    }
  };

  const isLinked = (provider) => {
    if (provider === 'azure') {
      return identities.some(id => ['azure', 'microsoft', 'azuread'].includes(id.provider));
    }
    return identities.some(id => id.provider === provider);
  };

  const handleDeleteAccount = async () => {
    if (!session?.user?.id) return;
    
    setLoading(prev => ({ ...prev, delete: true }));
    setErrorMsg('');
    
    try {
      // 1. Delete from application backend
      const response = await fetch(`http://localhost:5000/api/users/${session.user.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete account');
      }
      
      // 2. Clear session locally and sign out from Supabase
      await supabase.auth.signOut();
      
      setSuccessMsg('Your account has been successfully deleted.');
    } catch (error) {
      console.error('Delete account error:', error);
      setErrorMsg(error.message);
      throw error;
    } finally {
      setLoading(prev => ({ ...prev, delete: false }));
    }
  };

  return {
    loading,
    identities,
    errorMsg,
    successMsg,
    isLinked,
    handleSignIn,
    handleSignUp,
    handleLinkIdentity,
    handleUnlinkIdentity,
    handleDeleteAccount,
    setErrorMsg,
    setSuccessMsg,
  };
}
