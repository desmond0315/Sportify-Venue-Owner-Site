import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './App.css';

// Import venue components
import VenueOwnerApplication from './components/VenueOwnerApplication';
import VenueOwnerApp from './components/VenueOwnerApp';

function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          {/* Venue Owner Application */}
          <Route path="/apply" element={<VenueOwnerApplication />} />
          
          {/* Venue Owner Login & Dashboard */}
          <Route path="/login" element={<VenueOwnerApp />} />
          <Route path="/dashboard" element={<VenueOwnerApp />} />
          
          {/* Landing Page */}
          <Route path="/" element={<LandingPage />} />
          
          {/* Catch all route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

// Updated landing page with login button
const LandingPage = () => {
  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      padding: '20px'
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '20px',
        padding: '48px',
        textAlign: 'center',
        maxWidth: '600px',
        width: '100%',
        boxShadow: '0 20px 40px rgba(0,0,0,0.1)'
      }}>
        {/* Logo */}
        <div style={{
          width: '100px',
          height: '100px',
          background: 'linear-gradient(135deg, #FF8A50, #E8751A)',
          borderRadius: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 24px',
          color: 'white',
          fontSize: '48px',
          fontWeight: 'bold'
        }}>
          S
        </div>
        
        <h1 style={{
          fontSize: '48px',
          fontWeight: '800',
          background: 'linear-gradient(135deg, #FF8A50, #E8751A)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
          margin: '0 0 16px 0'
        }}>
          SPORTIFY
        </h1>
        
        <p style={{
          fontSize: '20px',
          color: '#6b7280',
          margin: '0 0 40px 0'
        }}>
          Venue Owner Portal
        </p>
        
        <div style={{
          display: 'flex',
          gap: '16px',
          justifyContent: 'center',
          flexWrap: 'wrap'
        }}>
          <a
            href="/apply"
            style={{
              display: 'inline-block',
              padding: '16px 32px',
              background: 'linear-gradient(135deg, #FF8A50, #E8751A)',
              color: 'white',
              textDecoration: 'none',
              borderRadius: '12px',
              fontWeight: '600',
              fontSize: '16px',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              boxShadow: '0 4px 12px rgba(255, 138, 80, 0.3)'
            }}
            onMouseEnter={(e) => {
              e.target.style.transform = 'translateY(-2px)';
              e.target.style.boxShadow = '0 8px 25px rgba(255, 138, 80, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = '0 4px 12px rgba(255, 138, 80, 0.3)';
            }}
          >
            Register Your Venue
          </a>
          
          <a
            href="/login"
            style={{
              display: 'inline-block',
              padding: '16px 32px',
              background: 'linear-gradient(135deg, #10b981, #059669)',
              color: 'white',
              textDecoration: 'none',
              borderRadius: '12px',
              fontWeight: '600',
              fontSize: '16px',
              transition: 'transform 0.2s ease, box-shadow 0.2s ease',
              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
            }}
            onMouseEnter={(e) => {
              e.target.style.transform = 'translateY(-2px)';
              e.target.style.boxShadow = '0 8px 25px rgba(16, 185, 129, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.3)';
            }}
          >
            Login to Dashboard
          </a>
        </div>
        
        <div style={{
          marginTop: '40px',
          padding: '24px',
          backgroundColor: '#f9fafb',
          borderRadius: '12px',
          border: '1px solid #e5e7eb'
        }}>
          <h3 style={{
            fontSize: '18px',
            fontWeight: '600',
            color: '#374151',
            margin: '0 0 12px 0'
          }}>
            Venue Owner Services
          </h3>
          <p style={{
            fontSize: '14px',
            color: '#6b7280',
            margin: '0 0 16px 0',
            lineHeight: '1.5'
          }}>
            Register your venue to start accepting bookings, or login to manage your existing venue.
          </p>
          <ul style={{
            textAlign: 'left',
            fontSize: '14px',
            color: '#6b7280',
            margin: 0,
            paddingLeft: '20px'
          }}>
            <li>Register and get admin approval</li>
            <li>Manage bookings and availability</li>
            <li>Update pricing and venue details</li>
            <li>View revenue and statistics</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default App;