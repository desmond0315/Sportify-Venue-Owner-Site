import React, { useState, useEffect } from 'react';
import VenueOwnerLogin from './VenueOwnerLogin';
import VenueOwnerDashboard from './VenueOwnerDashboard';

const VenueOwnerApp = () => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    const checkExistingSession = () => {
      try {
        const sessionData = localStorage.getItem('venueOwnerSession');
        if (sessionData) {
          const parsedSession = JSON.parse(sessionData);
          
          // Check if session is still valid (24 hours)
          const loginTime = new Date(parsedSession.loginTime);
          const now = new Date();
          const timeDiff = now - loginTime;
          const hoursDiff = timeDiff / (1000 * 60 * 60);
          
          if (hoursDiff < 24) {
            setUser(parsedSession);
          } else {
            // Session expired, remove it
            localStorage.removeItem('venueOwnerSession');
          }
        }
      } catch (error) {
        console.error('Error checking session:', error);
        localStorage.removeItem('venueOwnerSession');
      } finally {
        setIsLoading(false);
      }
    };

    checkExistingSession();
  }, []);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('venueOwnerSession');
  };

  if (isLoading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f7fafc'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '40px',
            height: '40px',
            border: '4px solid #f3f4f6',
            borderTop: '4px solid #10b981',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px'
          }} />
          <div>Loading...</div>
          <style>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      </div>
    );
  }

  return (
    <div>
      {user ? (
        <VenueOwnerDashboard 
          user={user} 
          onLogout={handleLogout} 
        />
      ) : (
        <VenueOwnerLogin 
          onLoginSuccess={handleLoginSuccess} 
        />
      )}
    </div>
  );
};

export default VenueOwnerApp;