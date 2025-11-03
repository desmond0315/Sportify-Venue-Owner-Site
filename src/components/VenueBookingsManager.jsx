import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, addDoc, deleteDoc, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Calendar, Clock, XCircle, Plus, Trash2, AlertCircle } from 'lucide-react';

const VenueBookingsManager = ({ venueId, venueName }) => {
  const [bookings, setBookings] = useState([]);
  const [blockedSlots, setBlockedSlots] = useState([]);
  const [filteredBookings, setFilteredBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [courts, setCourts] = useState([]);
  const [venueOperatingHours, setVenueOperatingHours] = useState({ start: 7, end: 22 });
  const [dateStats, setDateStats] = useState({
    total: 0,
    confirmed: 0,
    cancelled: 0
  });

  // Block slots state
  const [showBlockForm, setShowBlockForm] = useState(false);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [selectedCourts, setSelectedCourts] = useState([]);
  const [duration, setDuration] = useState(1);
  const [blockReason, setBlockReason] = useState('');
  const [timeSlots, setTimeSlots] = useState([]);
  const [isBlocking, setIsBlocking] = useState(false);

  useEffect(() => {
    loadBookings();
    loadBlockedSlots();
    loadCourts();
    generateTimeSlots();
  }, [venueId]);

  useEffect(() => {
    applyFilters();
  }, [bookings, blockedSlots, selectedDate]);

  useEffect(() => {
    const loadCourtsAndHours = async () => {
      if (venueId) {
        try {
          const venueDoc = await getDoc(doc(db, 'venues', venueId));
          if (venueDoc.exists()) {
            const venueData = venueDoc.data();
            const operatingHours = venueData.operatingHours;
            
            if (operatingHours) {
              let earliestHour = 24;
              let latestHour = 0;
              
              Object.keys(operatingHours).forEach(day => {
                const dayHours = operatingHours[day];
                if (dayHours && !dayHours.closed && dayHours.open && dayHours.close) {
                  const openHour = parseInt(dayHours.open.split(':')[0]);
                  const closeHour = parseInt(dayHours.close.split(':')[0]);
                  
                  if (openHour < earliestHour) earliestHour = openHour;
                  if (closeHour > latestHour) latestHour = closeHour;
                }
              });
              
              if (earliestHour < 24 && latestHour > 0) {
                setVenueOperatingHours({ start: earliestHour, end: latestHour });
              }
            }
          }
        } catch (error) {
          console.error('Error loading operating hours:', error);
        }
      }
    };
    
    if (venueId) {
      loadCourtsAndHours();
    }
  }, [venueId]);

  const loadBookings = async () => {
    if (!venueId) return;

    setIsLoading(true);
    try {
      const bookingsRef = collection(db, 'bookings');
      const q = query(bookingsRef, where('venueId', '==', venueId));

      const snapshot = await getDocs(q);
      const bookingsData = snapshot.docs.map(doc => {
        const data = doc.data();
        const courtNum = data.courtNumber || 1;
        const duration = data.duration || 1;
        
        let timeSlot = '';
        let startTime = data.startTime || data.timeSlot || '09:00';
        let endTime = data.endTime || '';
        
        if (endTime) {
          timeSlot = `${startTime}-${endTime}`;
        } else {
          const [hours, minutes = 0] = startTime.split(':').map(Number);
          const endHour = hours + parseInt(duration);
          const endMin = minutes;
          endTime = `${endHour.toString().padStart(2, '0')}:${endMin.toString().padStart(2, '0')}`;
          timeSlot = `${startTime}-${endTime}`;
        }
        
        return {
          id: doc.id,
          ...data,
          courtNumber: courtNum,
          timeSlot: timeSlot,
          duration: duration
        };
      });

      setBookings(bookingsData);
    } catch (error) {
      console.error('Error loading bookings:', error);
      alert('Failed to load bookings. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadBlockedSlots = async () => {
    if (!venueId) return;

    try {
      const blocksRef = collection(db, 'blockedTimeSlots');
      const q = query(
        blocksRef,
        where('venueId', '==', venueId),
        where('isActive', '==', true)
      );

      const snapshot = await getDocs(q);
      const blocksData = snapshot.docs.map(doc => {
        const data = doc.data();
        const timeSlot = `${data.timeSlot}-${data.endTime}`;
        
        return {
          id: doc.id,
          ...data,
          timeSlot: timeSlot,
          isBlocked: true
        };
      });

      setBlockedSlots(blocksData);
    } catch (error) {
      console.error('Error loading blocked slots:', error);
    }
  };

  const loadCourts = async () => {
  if (!venueId) return;
  
  try {
  
    const courtsRef = collection(db, 'venues', venueId, 'courts');
    const courtsSnapshot = await getDocs(courtsRef);
    
    if (!courtsSnapshot.empty) {
      const courtsData = courtsSnapshot.docs.map((courtDoc, index) => {
        const courtData = courtDoc.data();
        return {
          id: courtDoc.id,  // This will be "5qjMoMYlw1ZLTK9NNS8G", etc.
          name: courtData.courtName || courtDoc.id,
          type: courtData.courtType || 'Indoor',
          courtNumber: courtData.courtNumber || index + 1
        };
      });
      
      console.log(' Loaded courts from subcollection:', courtsData);
      setCourts(courtsData);
    } else {
      console.log(' No courts found in subcollection');
    }
  } catch (error) {
    console.error('Error loading courts:', error);
  }
};
  const generateTimeSlots = async () => {
    if (!venueId) return;
    
    try {
      const venueDoc = await getDoc(doc(db, 'venues', venueId));
      if (venueDoc.exists()) {
        const venueData = venueDoc.data();
        const operatingHours = venueData.operatingHours;
        
        let earliestHour = 6;
        let latestHour = 23;
        
        if (operatingHours) {
          Object.keys(operatingHours).forEach(day => {
            const dayHours = operatingHours[day];
            if (dayHours && !dayHours.closed) {
              const openHour = parseInt(dayHours.open?.split(':')[0] || 6);
              const closeHour = parseInt(dayHours.close?.split(':')[0] || 23);
              if (openHour < earliestHour) earliestHour = openHour;
              if (closeHour > latestHour) latestHour = closeHour;
            }
          });
        }
        
        const slots = [];
        for (let hour = earliestHour; hour < latestHour; hour++) {
          slots.push(`${hour.toString().padStart(2, '0')}:00`);
        }
        setTimeSlots(slots);
      }
    } catch (error) {
      console.error('Error generating time slots:', error);
    }
  };

  const applyFilters = () => {
    const dateBookings = bookings.filter(b => b.date === selectedDate);
    const dateBlocks = blockedSlots.filter(b => b.date === selectedDate);
    
    const total = dateBookings.length;
    const confirmed = dateBookings.filter(b => b.status === 'confirmed').length;
    const cancelled = dateBookings.filter(b => b.status === 'cancelled').length;
    
    setDateStats({ total, confirmed, cancelled });
    
    const confirmedBookings = dateBookings.filter(b => b.status === 'confirmed');
    const combinedData = [...confirmedBookings, ...dateBlocks];
    
    setFilteredBookings(combinedData);
  };

  //Block time slot function
  const blockTimeSlot = async () => {
    if (!selectedTimeSlot || selectedCourts.length === 0) {
      alert('Please select time slot and at least one court');
      return;
    }

    setIsBlocking(true);
    try {
      const promises = selectedCourts.map(async (courtId) => {
        const court = courts.find(c => c.id === courtId);
        
        const startHour = parseInt(selectedTimeSlot.split(':')[0]);
        const endHour = startHour + duration;
        const endTime = `${endHour.toString().padStart(2, '0')}:00`;
        
        const blockData = {
          venueId,
          venueName,
          courtId,
          courtName: court?.name || 'Unknown Court',
          courtNumber: court?.courtNumber || 1,
          date: selectedDate,
          timeSlot: selectedTimeSlot,
          endTime,
          duration,
          reason: blockReason || 'Blocked by venue owner',
          status: 'blocked',
          createdAt: new Date(),
          createdBy: 'venue_owner',
          isActive: true
        };

        return addDoc(collection(db, 'blockedTimeSlots'), blockData);
      });

      await Promise.all(promises);
      
      alert(`Successfully blocked ${selectedCourts.length} court(s)`);
      
      setSelectedTimeSlot('');
      setSelectedCourts([]);
      setDuration(1);
      setBlockReason('');
      setShowBlockForm(false);
      
      loadBlockedSlots();
    } catch (error) {
      console.error('Error blocking time slot:', error);
      alert('Failed to block time slot. Please try again.');
    } finally {
      setIsBlocking(false);
    }
  };

  // Unblock function
  const unblockTimeSlot = async (blockId) => {
    if (!window.confirm('Are you sure you want to unblock this time slot?')) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'blockedTimeSlots', blockId));
      alert('Time slot unblocked successfully');
      loadBlockedSlots();
    } catch (error) {
      console.error('Error unblocking time slot:', error);
      alert('Failed to unblock time slot. Please try again.');
    }
  };

  const toggleCourtSelection = (courtId) => {
    setSelectedCourts(prev => {
      if (prev.includes(courtId)) {
        return prev.filter(id => id !== courtId);
      } else {
        return [...prev, courtId];
      }
    });
  };

  const selectAllCourts = () => {
    if (selectedCourts.length === courts.length) {
      setSelectedCourts([]);
    } else {
      setSelectedCourts(courts.map(c => c.id));
    }
  };

  const updateBookingStatus = async (bookingId, newStatus) => {
    setIsUpdating(true);
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        status: newStatus,
        updatedAt: new Date()
      });

      setBookings(prev => prev.map(b => 
        b.id === bookingId ? { ...b, status: newStatus } : b
      ));

      setSelectedBooking(null);
      alert(`Booking ${newStatus} successfully!`);
    } catch (error) {
      console.error('Error updating booking:', error);
      alert('Failed to update booking status. Please try again.');
    } finally {
      setIsUpdating(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: '#f59e0b',
      confirmed: '#10b981',
      cancelled: '#ef4444',
      completed: '#6b7280',
      blocked: '#ef4444'
    };
    return colors[status] || '#9ca3af';
  };

  const getStatusBgColor = (status) => {
    const colors = {
      pending: '#fef3c7',
      confirmed: '#d1fae5',
      cancelled: '#fee2e2',
      completed: '#f3f4f6',
      blocked: '#fee2e2'
    };
    return colors[status] || '#f9fafb';
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const generateTimeSlotList = () => {
    const slots = [];
    for (let hour = venueOperatingHours.start; hour <= venueOperatingHours.end; hour++) {
      slots.push(`${hour.toString().padStart(2, '0')}:00`);
    }
    return slots;
  };

  const getBookingForCourtAndTime = (court, timeSlot) => {
    return filteredBookings.find(booking => {
      const courtMatches = 
        booking.courtNumber === court.courtNumber || 
        booking.courtId === court.id;
      
      if (!courtMatches) return false;
      
      const [startTime, endTime] = booking.timeSlot?.split('-') || ['', ''];
      if (!startTime || !endTime) return false;
      
      const [startHour, startMin] = startTime.split(':').map(Number);
      const [endHour, endMin] = endTime.split(':').map(Number);
      const [slotHour, slotMin] = timeSlot.split(':').map(Number);
      
      const startMinutes = startHour * 60 + (startMin || 0);
      const endMinutes = endHour * 60 + (endMin || 0);
      const slotMinutes = slotHour * 60 + (slotMin || 0);
      
      return slotMinutes >= startMinutes && slotMinutes < endMinutes;
    });
  };

  const getBookingSpan = (booking) => {
    const [startTime, endTime] = booking.timeSlot?.split('-') || ['', ''];
    const [startHour, startMin] = startTime.split(':').map(Number);
    const [endHour, endMin] = endTime.split(':').map(Number);
    
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    const durationMinutes = endMinutes - startMinutes;
    
    return Math.ceil(durationMinutes / 60);
  };

  const isBookingStart = (booking, timeSlot) => {
    const [startTime] = booking.timeSlot?.split('-') || [''];
    return startTime === timeSlot;
  };

  const BookingDetailModal = () => {
    if (!selectedBooking) return null;

    if (selectedBooking.isBlocked) {
      return (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px'
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            boxShadow: '0 20px 25px rgba(0, 0, 0, 0.1)',
            maxWidth: '500px',
            width: '100%'
          }}>
            <div style={{
              padding: '24px',
              borderBottom: '1px solid #e5e7eb'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1f2937', margin: 0 }}>
                  Blocked Time Slot
                </h2>
                <button
                  onClick={() => setSelectedBooking(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '24px',
                    color: '#6b7280',
                    cursor: 'pointer',
                    padding: '4px'
                  }}
                >
                  ×
                </button>
              </div>
            </div>

            <div style={{ padding: '24px' }}>
              <div style={{
                display: 'inline-block',
                padding: '6px 16px',
                backgroundColor: '#fee2e2',
                color: '#ef4444',
                borderRadius: '20px',
                fontSize: '14px',
                fontWeight: '600',
                marginBottom: '24px'
              }}>
                BLOCKED
              </div>

              <div style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '12px' }}>
                  Block Information
                </h3>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Court</label>
                    <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937', fontWeight: '500' }}>
                      {selectedBooking.courtName}
                    </p>
                  </div>
                  <div>
                    <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Date</label>
                    <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937', fontWeight: '500' }}>
                      {formatDate(selectedBooking.date)}
                    </p>
                  </div>
                  <div>
                    <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Time</label>
                    <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937', fontWeight: '500' }}>
                      {selectedBooking.timeSlot}
                    </p>
                  </div>
                  <div>
                    <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Duration</label>
                    <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937' }}>
                      {selectedBooking.duration} hour(s)
                    </p>
                  </div>
                  {selectedBooking.reason && (
                    <div>
                      <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Reason</label>
                      <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937', fontStyle: 'italic' }}>
                        {selectedBooking.reason}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={() => {
                  unblockTimeSlot(selectedBooking.id);
                  setSelectedBooking(null);
                }}
                style={{
                  width: '100%',
                  padding: '12px',
                  backgroundColor: '#ef4444',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                <Trash2 size={16} />
                Unblock This Slot
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Original booking modal (keeping existing code)
    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '20px'
      }}>
        <div style={{
          backgroundColor: 'white',
          borderRadius: '16px',
          boxShadow: '0 20px 25px rgba(0, 0, 0, 0.1)',
          maxWidth: '600px',
          width: '100%',
          maxHeight: '90vh',
          overflow: 'auto'
        }}>
          <div style={{
            padding: '24px',
            borderBottom: '1px solid #e5e7eb'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1f2937', margin: 0 }}>
                Booking Details
              </h2>
              <button
                onClick={() => setSelectedBooking(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: '4px'
                }}
              >
                ×
              </button>
            </div>
          </div>

          <div style={{ padding: '24px' }}>
            <div style={{
              display: 'inline-block',
              padding: '6px 16px',
              backgroundColor: getStatusBgColor(selectedBooking.status),
              color: getStatusColor(selectedBooking.status),
              borderRadius: '20px',
              fontSize: '14px',
              fontWeight: '600',
              textTransform: 'capitalize',
              marginBottom: '24px'
            }}>
              {selectedBooking.status}
            </div>

            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '12px' }}>
                Customer Information
              </h3>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Name</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937', fontWeight: '500' }}>
                    {selectedBooking.userName}
                  </p>
                </div>
                <div>
                  <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Email</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937' }}>
                    {selectedBooking.userEmail}
                  </p>
                </div>
                <div>
                  <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Phone</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937' }}>
                    {selectedBooking.userPhone}
                  </p>
                </div>
              </div>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '12px' }}>
                Booking Information
              </h3>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Date</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937', fontWeight: '500' }}>
                    {formatDate(selectedBooking.date)}
                  </p>
                </div>
                <div>
                  <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Time</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937', fontWeight: '500' }}>
                    {selectedBooking.timeSlot}
                  </p>
                </div>
                <div>
                  <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Duration</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937' }}>
                    {selectedBooking.duration} hour(s)
                  </p>
                </div>
                <div>
                  <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Court</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '15px', color: '#1f2937' }}>
                    {selectedBooking.courtName || selectedBooking.courtId} - {selectedBooking.courtType}
                  </p>
                </div>
              </div>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#374151', marginBottom: '12px' }}>
                Payment Information
              </h3>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>Price per Hour</span>
                  <span style={{ fontSize: '15px', color: '#1f2937', fontWeight: '500' }}>
                    RM {selectedBooking.pricePerHour}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '14px', color: '#6b7280' }}>Duration</span>
                  <span style={{ fontSize: '15px', color: '#1f2937', fontWeight: '500' }}>
                    {selectedBooking.duration} hour(s)
                  </span>
                </div>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '12px',
                  borderTop: '2px solid #e5e7eb'
                }}>
                  <span style={{ fontSize: '16px', color: '#1f2937', fontWeight: '600' }}>Total</span>
                  <span style={{ fontSize: '20px', color: '#10b981', fontWeight: '700' }}>
                    RM {selectedBooking.totalPrice}
                  </span>
                </div>
                <div>
                  <label style={{ fontSize: '13px', color: '#6b7280', fontWeight: '500' }}>Payment Status</label>
                  <p style={{
                    margin: '4px 0 0 0',
                    fontSize: '15px',
                    color: selectedBooking.paymentStatus === 'pending' ? '#f59e0b' : '#10b981',
                    fontWeight: '600',
                    textTransform: 'capitalize'
                  }}>
                    {selectedBooking.paymentStatus}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {selectedBooking.status === 'pending' && (
            <div style={{
              padding: '24px',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              gap: '12px'
            }}>
              <button
                onClick={() => updateBookingStatus(selectedBooking.id, 'confirmed')}
                disabled={isUpdating}
                style={{
                  flex: 1,
                  padding: '12px 24px',
                  backgroundColor: isUpdating ? '#9ca3af' : '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: isUpdating ? 'not-allowed' : 'pointer',
                  fontWeight: '600',
                  fontSize: '14px'
                }}
              >
                {isUpdating ? 'Updating...' : 'Cancel Booking'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div style={{
        minHeight: '400px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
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
          <div style={{ color: '#6b7280' }}>Loading bookings...</div>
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
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 'bold', color: '#1f2937', margin: '0 0 8px 0' }}>
          Bookings Management
        </h1>
        <p style={{ fontSize: '16px', color: '#6b7280', margin: 0 }}>
          View and manage all bookings for {venueName}
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '16px',
        marginBottom: '32px'
      }}>
        {[
          { label: 'Total Bookings', count: dateStats.total, color: '#3b82f6', bgColor: '#dbeafe' },
          { label: 'Confirmed', count: dateStats.confirmed, color: '#10b981', bgColor: '#d1fae5' },
          { label: 'Cancelled', count: dateStats.cancelled, color: '#ef4444', bgColor: '#fee2e2' }
        ].map((stat, index) => (
          <div key={index} style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '12px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
            border: '1px solid #e5e7eb'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div>
                <p style={{ fontSize: '13px', color: '#6b7280', margin: '0 0 8px 0', fontWeight: '500' }}>
                  {stat.label}
                </p>
                <p style={{ fontSize: '28px', fontWeight: 'bold', color: '#1f2937', margin: 0 }}>
                  {stat.count}
                </p>
              </div>
              <div style={{
                width: '48px',
                height: '48px',
                backgroundColor: stat.bgColor,
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <div style={{ width: '24px', height: '24px', backgroundColor: stat.color, borderRadius: '4px' }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{
        backgroundColor: 'white',
        padding: '20px',
        borderRadius: '12px',
        boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
        border: '1px solid #e5e7eb',
        marginBottom: '24px'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap'
        }}>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600', color: '#374151' }}>
              Select Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{
                width: '100%',
                padding: '10px',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '12px', alignSelf: 'flex-end' }}>
            {/*  Block Time Slots Button */}
            <button
              onClick={() => setShowBlockForm(!showBlockForm)}
              style={{
                padding: '10px 20px',
                backgroundColor: showBlockForm ? '#6b7280' : '#ef4444',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              {showBlockForm ? <XCircle size={18} /> : '🚫'}
              {showBlockForm ? 'Cancel' : 'Block Time Slots'}
            </button>

            <button
              onClick={() => {
                loadBookings();
                loadBlockedSlots();
              }}
              style={{
                padding: '10px 20px',
                backgroundColor: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              🔄 Refresh
            </button>
          </div>
        </div>
      </div>

      {/*Block Form */}
      {showBlockForm && (
        <div style={{
          backgroundColor: 'white',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '2px solid #ef4444',
          marginBottom: '24px'
        }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
            Block Time Slot
          </h3>

          <div style={{ marginBottom: '20px' }}>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              fontSize: '14px',
              fontWeight: '600',
              color: '#374151'
            }}>
              <Clock size={16} style={{ display: 'inline', marginRight: '6px' }} />
              Select Time Slot
            </label>
            <select
              value={selectedTimeSlot}
              onChange={(e) => setSelectedTimeSlot(e.target.value)}
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            >
              <option value="">-- Select Time --</option>
              {timeSlots.map(slot => (
                <option key={slot} value={slot}>{slot}</option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              fontSize: '14px',
              fontWeight: '600',
              color: '#374151'
            }}>
              Duration (hours)
            </label>
            <input
              type="number"
              min="1"
              max="12"
              value={duration}
              onChange={(e) => setDuration(parseInt(e.target.value) || 1)}
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
            {selectedTimeSlot && (
              <p style={{ marginTop: '8px', fontSize: '13px', color: '#6b7280' }}>
                Blocking from {selectedTimeSlot} to {(() => {
                  const startHour = parseInt(selectedTimeSlot.split(':')[0]);
                  const endHour = startHour + duration;
                  return `${endHour.toString().padStart(2, '0')}:00`;
                })()}
              </p>
            )}
          </div>

          <div style={{ marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#374151'
              }}>
                Select Courts ({selectedCourts.length} selected)
              </label>
              <button
                onClick={selectAllCourts}
                style={{
                  padding: '6px 12px',
                  backgroundColor: '#f3f4f6',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: '500',
                  color: '#374151'
                }}
              >
                {selectedCourts.length === courts.length ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
              gap: '12px'
            }}>
              {courts.map(court => (
                <div
                  key={court.id}
                  onClick={() => toggleCourtSelection(court.id)}
                  style={{
                    padding: '12px',
                    border: `2px solid ${selectedCourts.includes(court.id) ? '#ef4444' : '#e5e7eb'}`,
                    backgroundColor: selectedCourts.includes(court.id) ? '#fee2e2' : 'white',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    fontWeight: '500'
                  }}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <div style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '4px',
                      border: `2px solid ${selectedCourts.includes(court.id) ? '#ef4444' : '#d1d5db'}`,
                      backgroundColor: selectedCourts.includes(court.id) ? '#ef4444' : 'white',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      {selectedCourts.includes(court.id) && (
                        <div style={{ color: 'white', fontSize: '12px', fontWeight: 'bold' }}>✓</div>
                      )}
                    </div>
                    <span style={{ color: '#1f2937', fontSize: '14px' }}>{court.name}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              fontSize: '14px',
              fontWeight: '600',
              color: '#374151'
            }}>
              Reason (Optional)
            </label>
            <textarea
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="e.g., Maintenance, Private event, Court repair..."
              rows="3"
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                boxSizing: 'border-box',
                resize: 'vertical',
                fontFamily: 'inherit'
              }}
            />
          </div>

          <button
            onClick={blockTimeSlot}
            disabled={isBlocking || !selectedTimeSlot || selectedCourts.length === 0}
            style={{
              width: '100%',
              padding: '14px',
              backgroundColor: isBlocking || !selectedTimeSlot || selectedCourts.length === 0 ? '#9ca3af' : '#ef4444',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: isBlocking || !selectedTimeSlot || selectedCourts.length === 0 ? 'not-allowed' : 'pointer',
              fontWeight: '600',
              fontSize: '15px'
            }}
          >
            {isBlocking ? 'Blocking...' : 'Block Time Slot'}
          </button>
        </div>
      )}

      {filteredBookings.length === 0 ? (
        <div style={{
          backgroundColor: 'white',
          padding: '60px 20px',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>🔭</div>
          <h3 style={{ color: '#6b7280', margin: '0 0 8px 0' }}>No Bookings or Blocks</h3>
          <p style={{ color: '#9ca3af', margin: 0 }}>
            No confirmed bookings or blocked slots for the selected date
          </p>
        </div>
      ) : (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb',
          padding: '24px'
        }}>
          <div style={{
            marginBottom: '20px',
            padding: '16px',
            backgroundColor: '#f0f9ff',
            borderRadius: '8px',
            border: '1px solid #bae6fd'
          }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', fontWeight: '600', color: '#0c4a6e' }}>
              {formatDate(selectedDate)}
            </h3>
            <p style={{ margin: 0, fontSize: '14px', color: '#075985' }}>
              {filteredBookings.filter(b => !b.isBlocked).length} confirmed booking(s) • {filteredBookings.filter(b => b.isBlocked).length} blocked slot(s) • {courts.length} court(s)
            </p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ 
              width: '100%', 
              borderCollapse: 'collapse',
              minWidth: '800px'
            }}>
              <thead>
                <tr>
                  <th style={{
                    padding: '16px',
                    backgroundColor: '#f9fafb',
                    border: '2px solid #e5e7eb',
                    fontSize: '14px',
                    fontWeight: '600',
                    color: '#374151',
                    textAlign: 'center',
                    width: '100px',
                    position: 'sticky',
                    left: 0,
                    zIndex: 10
                  }}>
                    Time
                  </th>
                  {courts.map(court => (
                    <th key={court.id} style={{
                      padding: '16px',
                      backgroundColor: '#f9fafb',
                      border: '2px solid #e5e7eb',
                      fontSize: '14px',
                      fontWeight: '600',
                      color: '#374151',
                      textAlign: 'center',
                      minWidth: '200px'
                    }}>
                      <div>{court.name}</div>
                      <div style={{
                        fontSize: '12px',
                        color: '#6b7280',
                        fontWeight: '500',
                        marginTop: '4px'
                      }}>
                        {court.type}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {generateTimeSlotList().map((timeSlot) => (
                  <tr key={timeSlot}>
                    <td style={{
                      padding: '12px',
                      backgroundColor: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      fontSize: '13px',
                      fontWeight: '600',
                      color: '#6b7280',
                      textAlign: 'center',
                      position: 'sticky',
                      left: 0,
                      zIndex: 5
                    }}>
                      {timeSlot}
                    </td>
                    {courts.map(court => {
                      const booking = getBookingForCourtAndTime(court, timeSlot);
                      const isStart = booking && isBookingStart(booking, timeSlot);
                      
                      if (booking && !isStart) {
                        return null;
                      }
                      
                      const rowSpan = booking ? getBookingSpan(booking) : 1;
                      const isBlocked = booking?.isBlocked;
                      
                      return (
                        <td 
                          key={court.id}
                          rowSpan={rowSpan}
                          onClick={() => booking && setSelectedBooking(booking)}
                          style={{
                            padding: booking ? '16px' : '8px',
                            border: '1px solid #e5e7eb',
                            backgroundColor: isBlocked ? '#fee2e2' : (booking ? '#d1fae5' : 'white'),
                            cursor: booking ? 'pointer' : 'default',
                            verticalAlign: 'middle',
                            transition: 'all 0.2s ease',
                            position: 'relative',
                            textAlign: 'center'
                          }}
                          onMouseEnter={(e) => {
                            if (booking) {
                              e.currentTarget.style.transform = 'scale(1.02)';
                              e.currentTarget.style.boxShadow = isBlocked 
                                ? '0 4px 12px rgba(239, 68, 68, 0.3)'
                                : '0 4px 12px rgba(16, 185, 129, 0.3)';
                              e.currentTarget.style.zIndex = '3';
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (booking) {
                              e.currentTarget.style.transform = 'scale(1)';
                              e.currentTarget.style.boxShadow = 'none';
                              e.currentTarget.style.zIndex = '1';
                            }
                          }}
                        >
                          {booking ? (
                            <div>
                              {isBlocked ? (
                                <>
                                  <div style={{
                                    fontSize: '16px',
                                    fontWeight: '700',
                                    color: '#991b1b',
                                    marginBottom: '4px'
                                  }}>
                                    🚫 BLOCKED
                                  </div>
                                  <div style={{
                                    fontSize: '12px',
                                    color: '#dc2626',
                                    fontWeight: '500'
                                  }}>
                                    {booking.timeSlot}
                                  </div>
                                  {booking.reason && (
                                    <div style={{
                                      fontSize: '11px',
                                      color: '#7f1d1d',
                                      marginTop: '4px',
                                      fontStyle: 'italic'
                                    }}>
                                      {booking.reason}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <>
                                  <div style={{
                                    fontSize: '16px',
                                    fontWeight: '700',
                                    color: '#065f46',
                                    marginBottom: '4px'
                                  }}>
                                    {booking.userName}
                                  </div>
                                  <div style={{
                                    fontSize: '12px',
                                    color: '#059669',
                                    fontWeight: '500'
                                  }}>
                                    {booking.timeSlot}
                                  </div>
                                </>
                              )}
                            </div>
                          ) : (
                            <div style={{
                              fontSize: '12px',
                              color: '#d1d5db',
                              fontStyle: 'italic'
                            }}>
                              Available
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <BookingDetailModal />
    </div>
  );
};

export default VenueBookingsManager;