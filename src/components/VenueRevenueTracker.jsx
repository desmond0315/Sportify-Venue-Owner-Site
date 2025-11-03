import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';

const VenueRevenueTracker = ({ venueId }) => {
  const [revenueData, setRevenueData] = useState({
    pendingAmount: 0,
    pendingCount: 0,
    releasedAmount: 0,
    releasedCount: 0,
    totalRevenue: 0
  });
  const [recentPayments, setRecentPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (venueId) {
      loadRevenueData();
    }
  }, [venueId]);

  const loadRevenueData = async () => {
    setIsLoading(true);
    try {
      // Get all bookings for this venue
      const bookingsRef = collection(db, 'bookings');
      const q = query(
        bookingsRef,
        where('venueId', '==', venueId)
      );

      const snapshot = await getDocs(q);
      const allBookings = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Filter for relevant payment statuses
      const bookings = allBookings.filter(booking => {
        const status = booking.paymentStatus?.toLowerCase();
        return status === 'completed' || 
               status === 'paid' || 
               status === 'held_by_admin' || 
               status === 'released_to_venue';
      });

      // Calculate revenue stats
      const pending = bookings.filter(b => {
        const status = b.paymentStatus?.toLowerCase();
        return status === 'completed' || status === 'paid' || status === 'held_by_admin';
      });
      const released = bookings.filter(b => 
        b.paymentStatus?.toLowerCase() === 'released_to_venue'
      );

      const pendingAmount = pending.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
      const releasedAmount = released.reduce((sum, b) => sum + (b.totalPrice || 0), 0);

      setRevenueData({
        pendingAmount,
        pendingCount: pending.length,
        releasedAmount,
        releasedCount: released.length,
        totalRevenue: releasedAmount
      });

      // Get recent 5 released payments
      const recentReleased = released
        .sort((a, b) => {
          const aTime = a.releasedAt?.toMillis() || 0;
          const bTime = b.releasedAt?.toMillis() || 0;
          return bTime - aTime;
        })
        .slice(0, 5);

      setRecentPayments(recentReleased);
    } catch (error) {
      console.error('Error loading revenue data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    try {
      const date = timestamp.toDate();
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return 'N/A';
    }
  };

  if (isLoading) {
    return (
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '40px',
        textAlign: 'center',
        boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
        border: '1px solid #e5e7eb'
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: '4px solid #f3f4f6',
          borderTop: '4px solid #10b981',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
          margin: '0 auto 16px'
        }} />
        <p style={{ color: '#6b7280' }}>Loading revenue data...</p>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <div>
      {/* Revenue Overview Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '20px',
        marginBottom: '32px'
      }}>
        {/* Total Revenue Card */}
        <div style={{
          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
          borderRadius: '16px',
          padding: '24px',
          color: 'white',
          boxShadow: '0 10px 40px rgba(16, 185, 129, 0.3)',
          position: 'relative',
          overflow: 'hidden'
        }}>
          <div style={{
            position: 'absolute',
            top: '-20px',
            right: '-20px',
            width: '100px',
            height: '100px',
            background: 'rgba(255,255,255,0.1)',
            borderRadius: '50%'
          }} />
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '12px'
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1.41 16.09V20h-2.67v-1.93c-1.71-.36-3.16-1.46-3.27-3.4h1.96c.1 1.05.82 1.87 2.65 1.87 1.96 0 2.4-.98 2.4-1.59 0-.83-.44-1.61-2.67-2.14-2.48-.6-4.18-1.62-4.18-3.67 0-1.72 1.39-2.84 3.11-3.21V4h2.67v1.95c1.86.45 2.79 1.86 2.85 3.39H14.3c-.05-1.11-.64-1.87-2.22-1.87-1.5 0-2.4.68-2.4 1.64 0 .84.65 1.39 2.67 1.91s4.18 1.39 4.18 3.91c-.01 1.83-1.38 2.83-3.12 3.16z"/>
              </svg>
              <span style={{
                fontSize: '13px',
                opacity: 0.9,
                fontWeight: '600',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                Total Revenue Received
              </span>
            </div>
            <h3 style={{
              fontSize: '36px',
              fontWeight: '800',
              margin: '0 0 8px 0',
              lineHeight: '1'
            }}>
              RM {revenueData.totalRevenue.toFixed(2)}
            </h3>
            <p style={{
              fontSize: '14px',
              opacity: 0.9,
              margin: 0
            }}>
              {revenueData.releasedCount} payment{revenueData.releasedCount !== 1 ? 's' : ''} released
            </p>
          </div>
        </div>

        {/* Pending Revenue Card */}
        <div style={{
          backgroundColor: 'white',
          padding: '24px',
          borderRadius: '16px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            marginBottom: '16px'
          }}>
            <div>
              <p style={{
                margin: '0 0 4px 0',
                fontSize: '13px',
                fontWeight: '600',
                color: '#6b7280',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                Pending (Held by Admin)
              </p>
              <h3 style={{
                margin: 0,
                fontSize: '32px',
                fontWeight: '800',
                color: '#1f2937',
                lineHeight: '1'
              }}>
                RM {revenueData.pendingAmount.toFixed(2)}
              </h3>
            </div>
            <div style={{
              width: '48px',
              height: '48px',
              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
              </svg>
            </div>
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <div style={{
              padding: '4px 10px',
              background: '#fef3c7',
              borderRadius: '20px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              <div style={{
                width: '6px',
                height: '6px',
                background: '#f59e0b',
                borderRadius: '50%',
                animation: 'pulse 2s infinite'
              }} />
              <span style={{
                fontSize: '12px',
                fontWeight: '600',
                color: '#d97706'
              }}>
                {revenueData.pendingCount} payment{revenueData.pendingCount !== 1 ? 's' : ''} pending
              </span>
            </div>
          </div>
        </div>

        {/* Released This Month Card */}
        <div style={{
          backgroundColor: 'white',
          padding: '24px',
          borderRadius: '16px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            marginBottom: '16px'
          }}>
            <div>
              <p style={{
                margin: '0 0 4px 0',
                fontSize: '13px',
                fontWeight: '600',
                color: '#6b7280',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                Released Payments
              </p>
              <h3 style={{
                margin: 0,
                fontSize: '32px',
                fontWeight: '800',
                color: '#1f2937',
                lineHeight: '1'
              }}>
                {revenueData.releasedCount}
              </h3>
            </div>
            <div style={{
              width: '48px',
              height: '48px',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
            }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
              </svg>
            </div>
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <div style={{
              padding: '4px 10px',
              background: '#d1fae5',
              borderRadius: '20px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="#059669">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
              </svg>
              <span style={{
                fontSize: '12px',
                fontWeight: '600',
                color: '#059669'
              }}>
                Total received
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Payments Section */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
        border: '1px solid #e5e7eb',
        overflow: 'hidden'
      }}>
        <div style={{
          padding: '24px',
          borderBottom: '1px solid #e5e7eb'
        }}>
          <h2 style={{
            fontSize: '20px',
            fontWeight: '700',
            color: '#1f2937',
            margin: 0
          }}>
            Recent Released Payments
          </h2>
        </div>

        {recentPayments.length === 0 ? (
          <div style={{
            padding: '40px',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>💰</div>
            <h3 style={{ color: '#6b7280', margin: '0 0 8px 0' }}>
              No Released Payments Yet
            </h3>
            <p style={{ color: '#9ca3af', margin: 0 }}>
              Payments will appear here once admin releases them
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                  <th style={{
                    padding: '16px',
                    textAlign: 'left',
                    fontSize: '13px',
                    fontWeight: '600',
                    color: '#6b7280',
                    textTransform: 'uppercase'
                  }}>
                    Booking Date
                  </th>
                  <th style={{
                    padding: '16px',
                    textAlign: 'left',
                    fontSize: '13px',
                    fontWeight: '600',
                    color: '#6b7280',
                    textTransform: 'uppercase'
                  }}>
                    Customer
                  </th>
                  <th style={{
                    padding: '16px',
                    textAlign: 'left',
                    fontSize: '13px',
                    fontWeight: '600',
                    color: '#6b7280',
                    textTransform: 'uppercase'
                  }}>
                    Court
                  </th>
                  <th style={{
                    padding: '16px',
                    textAlign: 'right',
                    fontSize: '13px',
                    fontWeight: '600',
                    color: '#6b7280',
                    textTransform: 'uppercase'
                  }}>
                    Amount
                  </th>
                  <th style={{
                    padding: '16px',
                    textAlign: 'left',
                    fontSize: '13px',
                    fontWeight: '600',
                    color: '#6b7280',
                    textTransform: 'uppercase'
                  }}>
                    Released On
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentPayments.map(payment => (
                  <tr key={payment.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                    <td style={{ padding: '16px', fontSize: '14px', color: '#1f2937', fontWeight: '500' }}>
                      {payment.date}
                    </td>
                    <td style={{ padding: '16px' }}>
                      <div style={{ fontSize: '14px', color: '#1f2937', fontWeight: '500' }}>
                        {payment.userName}
                      </div>
                      <div style={{ fontSize: '12px', color: '#6b7280' }}>
                        {payment.userEmail}
                      </div>
                    </td>
                    <td style={{ padding: '16px', fontSize: '14px', color: '#1f2937' }}>
                      {payment.courtName || `Court ${payment.courtNumber}`}
                    </td>
                    <td style={{
                      padding: '16px',
                      textAlign: 'right',
                      fontSize: '16px',
                      color: '#10b981',
                      fontWeight: '700'
                    }}>
                      RM {payment.totalPrice?.toFixed(2) || '0.00'}
                    </td>
                    <td style={{ padding: '16px', fontSize: '14px', color: '#6b7280' }}>
                      {formatDate(payment.releasedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }
      `}</style>
    </div>
  );
};

export default VenueRevenueTracker;