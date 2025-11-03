import React, { useState, useEffect } from 'react';
import { collection, addDoc, query, where, getDocs, deleteDoc, doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Calendar, Clock, XCircle, Plus, Trash2, AlertCircle } from 'lucide-react';

const VenueTimeSlotBlocker = ({ venueId, venueName }) => {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [selectedCourts, setSelectedCourts] = useState([]);
  const [duration, setDuration] = useState(1);
  const [blockReason, setBlockReason] = useState('');
  const [blockedSlots, setBlockedSlots] = useState([]);
  const [courts, setCourts] = useState([]);
  const [timeSlots, setTimeSlots] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    loadCourts();
    loadBlockedSlots();
  }, [venueId, selectedDate]);

  useEffect(() => {
    generateTimeSlots();
  }, [venueId]);

  const loadCourts = async () => {
  if (!venueId) return;
  
  try {
    //Query the courts SUBCOLLECTION
    const courtsRef = collection(db, 'venues', venueId, 'courts');
    const courtsSnapshot = await getDocs(courtsRef);
    
    if (!courtsSnapshot.empty) {
      const courtsData = courtsSnapshot.docs.map((courtDoc, index) => {
        const courtData = courtDoc.data();
        return {
          id: courtDoc.id,  // Correct court ID like "5qjMoMYlw1ZLTK9NNS8G"
          name: courtData.courtName || courtDoc.id,
          courtNumber: courtData.courtNumber || index + 1
        };
      });
      
      setCourts(courtsData);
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

  const loadBlockedSlots = async () => {
    if (!venueId) return;
    
    try {
      const blocksRef = collection(db, 'blockedTimeSlots');
      const q = query(
        blocksRef,
        where('venueId', '==', venueId),
        where('date', '==', selectedDate)
      );
      
      const snapshot = await getDocs(q);
      const blocks = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      setBlockedSlots(blocks);
    } catch (error) {
      console.error('Error loading blocked slots:', error);
    }
  };

  const blockTimeSlot = async () => {
    if (!selectedTimeSlot || selectedCourts.length === 0) {
      alert('Please select time slot and at least one court');
      return;
    }

    setIsLoading(true);
    try {
      // Create blocked slot for each selected court
      const promises = selectedCourts.map(async (courtId) => {
        const court = courts.find(c => c.id === courtId);
        
        // Calculate end time based on duration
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
      
      // Reset form
      setSelectedTimeSlot('');
      setSelectedCourts([]);
      setDuration(1);
      setBlockReason('');
      setShowForm(false);
      
      // Reload blocked slots
      loadBlockedSlots();
    } catch (error) {
      console.error('Error blocking time slot:', error);
      alert('Failed to block time slot. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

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

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '28px', fontWeight: 'bold', color: '#1f2937', margin: '0 0 8px 0' }}>
          Block Time Slots
        </h1>
        <p style={{ fontSize: '16px', color: '#6b7280', margin: 0 }}>
          Manually block time slots to prevent user bookings for {venueName}
        </p>
      </div>

      {/* Date Selector & Add Button */}
      <div style={{
        backgroundColor: 'white',
        padding: '20px',
        borderRadius: '12px',
        boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
        border: '1px solid #e5e7eb',
        marginBottom: '24px'
      }}>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              fontSize: '14px',
              fontWeight: '600',
              color: '#374151'
            }}>
              <Calendar size={16} style={{ display: 'inline', marginRight: '6px' }} />
              Select Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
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
          </div>

          <button
            onClick={() => setShowForm(!showForm)}
            style={{
              padding: '12px 24px',
              backgroundColor: showForm ? '#6b7280' : '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            {showForm ? <XCircle size={18} /> : <Plus size={18} />}
            {showForm ? 'Cancel' : 'Block New Slot'}
          </button>
        </div>
      </div>

      {/* Block Form */}
      {showForm && (
        <div style={{
          backgroundColor: 'white',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '2px solid #10b981',
          marginBottom: '24px'
        }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '20px' }}>
            Block Time Slot
          </h3>

          {/* Time Slot Selection */}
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

          {/* Duration Selection */}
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

          {/* Court Selection */}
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
                    border: `2px solid ${selectedCourts.includes(court.id) ? '#10b981' : '#e5e7eb'}`,
                    backgroundColor: selectedCourts.includes(court.id) ? '#d1fae5' : 'white',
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
                      border: `2px solid ${selectedCourts.includes(court.id) ? '#10b981' : '#d1d5db'}`,
                      backgroundColor: selectedCourts.includes(court.id) ? '#10b981' : 'white',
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

          {/* Reason */}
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

          {/* Submit Button */}
          <button
            onClick={blockTimeSlot}
            disabled={isLoading || !selectedTimeSlot || selectedCourts.length === 0}
            style={{
              width: '100%',
              padding: '14px',
              backgroundColor: isLoading || !selectedTimeSlot || selectedCourts.length === 0 ? '#9ca3af' : '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: isLoading || !selectedTimeSlot || selectedCourts.length === 0 ? 'not-allowed' : 'pointer',
              fontWeight: '600',
              fontSize: '15px'
            }}
          >
            {isLoading ? 'Blocking...' : 'Block Time Slot'}
          </button>
        </div>
      )}

      {/* Blocked Slots List */}
      <div style={{
        backgroundColor: 'white',
        padding: '24px',
        borderRadius: '12px',
        boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
        border: '1px solid #e5e7eb'
      }}>
        <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', marginBottom: '16px' }}>
          Blocked Slots for {formatDate(selectedDate)}
        </h3>

        {blockedSlots.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '40px',
            color: '#9ca3af'
          }}>
            <AlertCircle size={48} style={{ margin: '0 auto 16px', opacity: 0.5 }} />
            <p style={{ fontSize: '16px', margin: 0 }}>No blocked time slots for this date</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {blockedSlots.map(block => (
              <div
                key={block.id}
                style={{
                  padding: '16px',
                  border: '1px solid #fee2e2',
                  backgroundColor: '#fef2f2',
                  borderRadius: '8px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                    <span style={{
                      padding: '4px 12px',
                      backgroundColor: '#ef4444',
                      color: 'white',
                      borderRadius: '6px',
                      fontSize: '13px',
                      fontWeight: '600'
                    }}>
                      {block.timeSlot} - {block.endTime}
                    </span>
                    <span style={{
                      padding: '4px 12px',
                      backgroundColor: '#fee2e2',
                      color: '#991b1b',
                      borderRadius: '6px',
                      fontSize: '13px',
                      fontWeight: '600',
                      border: '1px solid #fecaca'
                    }}>
                      {block.courtName}
                    </span>
                  </div>
                  {block.reason && (
                    <p style={{
                      margin: 0,
                      fontSize: '14px',
                      color: '#6b7280',
                      fontStyle: 'italic'
                    }}>
                      Reason: {block.reason}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => unblockTimeSlot(block.id)}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: '#ef4444',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: '600',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Trash2 size={16} />
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default VenueTimeSlotBlocker;