import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

const OperatingHoursEditor = ({ venueData, onUpdate, onCancel }) => {
  const [operatingHours, setOperatingHours] = useState(
    venueData?.operatingHours || {
      monday: { open: '09:00', close: '18:00', closed: false },
      tuesday: { open: '09:00', close: '18:00', closed: false },
      wednesday: { open: '09:00', close: '18:00', closed: false },
      thursday: { open: '09:00', close: '18:00', closed: false },
      friday: { open: '09:00', close: '18:00', closed: false },
      saturday: { open: '09:00', close: '18:00', closed: false },
      sunday: { open: '09:00', close: '18:00', closed: false }
    }
  );
  const [isUpdating, setIsUpdating] = useState(false);

  const days = [
    { key: 'monday', label: 'Monday' },
    { key: 'tuesday', label: 'Tuesday' },
    { key: 'wednesday', label: 'Wednesday' },
    { key: 'thursday', label: 'Thursday' },
    { key: 'friday', label: 'Friday' },
    { key: 'saturday', label: 'Saturday' },
    { key: 'sunday', label: 'Sunday' }
  ];

  const handleDayChange = (day, field, value) => {
    setOperatingHours(prev => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value
      }
    }));
  };

  const copyToAllDays = (day) => {
    const sourceHours = operatingHours[day];
    const newHours = {};
    days.forEach(({ key }) => {
      newHours[key] = { ...sourceHours };
    });
    setOperatingHours(newHours);
  };

  const setWeekdaysOnly = () => {
    const weekdayHours = {
      monday: { open: '09:00', close: '18:00', closed: false },
      tuesday: { open: '09:00', close: '18:00', closed: false },
      wednesday: { open: '09:00', close: '18:00', closed: false },
      thursday: { open: '09:00', close: '18:00', closed: false },
      friday: { open: '09:00', close: '18:00', closed: false },
      saturday: { open: '09:00', close: '18:00', closed: true },
      sunday: { open: '09:00', close: '18:00', closed: true }
    };
    setOperatingHours(weekdayHours);
  };

  const setFullWeek = () => {
    const fullWeekHours = {};
    days.forEach(({ key }) => {
      fullWeekHours[key] = { open: '09:00', close: '18:00', closed: false };
    });
    setOperatingHours(fullWeekHours);
  };

  const handleSave = async () => {
    if (!venueData?.id) return;

    setIsUpdating(true);
    try {
      await updateDoc(doc(db, 'venues', venueData.id), {
        operatingHours: operatingHours,
        updatedAt: new Date()
      });

      // Update parent component
      if (onUpdate) {
        onUpdate({ ...venueData, operatingHours });
      }

      alert('Operating hours updated successfully!');
    } catch (error) {
      console.error('Error updating operating hours:', error);
      alert('Failed to update operating hours. Please try again.');
    } finally {
      setIsUpdating(false);
    }
  };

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
        borderRadius: '12px',
        boxShadow: '0 20px 25px rgba(0, 0, 0, 0.1)',
        maxWidth: '600px',
        width: '100%',
        maxHeight: '90vh',
        overflow: 'auto'
      }}>
        {/* Header */}
        <div style={{
          padding: '24px',
          borderBottom: '1px solid #e5e7eb'
        }}>
          <h2 style={{
            fontSize: '24px',
            fontWeight: 'bold',
            color: '#1f2937',
            margin: '0 0 8px 0'
          }}>
            Edit Operating Hours
          </h2>
          <p style={{
            fontSize: '14px',
            color: '#6b7280',
            margin: 0
          }}>
            Set your venue's operating hours for each day of the week
          </p>
        </div>

        {/* Quick Actions */}
        <div style={{
          padding: '20px 24px',
          backgroundColor: '#f9fafb',
          borderBottom: '1px solid #e5e7eb'
        }}>
          <h3 style={{
            fontSize: '16px',
            fontWeight: '600',
            color: '#374151',
            margin: '0 0 12px 0'
          }}>
            Quick Setup
          </h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={setFullWeek}
              style={{
                padding: '8px 16px',
                backgroundColor: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              Open 7 Days
            </button>
            <button
              onClick={setWeekdaysOnly}
              style={{
                padding: '8px 16px',
                backgroundColor: '#f59e0b',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500'
              }}
            >
              Weekdays Only
            </button>
          </div>
        </div>

        {/* Operating Hours Form */}
        <div style={{ padding: '24px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {days.map(({ key, label }) => (
              <div key={key} style={{
                display: 'grid',
                gridTemplateColumns: '120px 1fr 1fr auto auto',
                gap: '12px',
                alignItems: 'center',
                padding: '16px',
                backgroundColor: operatingHours[key]?.closed ? '#f3f4f6' : '#f9fafb',
                borderRadius: '8px',
                border: '1px solid #e5e7eb'
              }}>
                {/* Day Label */}
                <label style={{
                  fontWeight: '600',
                  color: operatingHours[key]?.closed ? '#9ca3af' : '#374151',
                  fontSize: '14px'
                }}>
                  {label}
                </label>

                {/* Opening Time */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    color: '#6b7280',
                    marginBottom: '4px'
                  }}>
                    Opens
                  </label>
                  <input
                    type="time"
                    value={operatingHours[key]?.open || '09:00'}
                    onChange={(e) => handleDayChange(key, 'open', e.target.value)}
                    disabled={operatingHours[key]?.closed}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: '1px solid #d1d5db',
                      borderRadius: '6px',
                      fontSize: '14px',
                      backgroundColor: operatingHours[key]?.closed ? '#f3f4f6' : 'white'
                    }}
                  />
                </div>

                {/* Closing Time */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    color: '#6b7280',
                    marginBottom: '4px'
                  }}>
                    Closes
                  </label>
                  <input
                    type="time"
                    value={operatingHours[key]?.close || '18:00'}
                    onChange={(e) => handleDayChange(key, 'close', e.target.value)}
                    disabled={operatingHours[key]?.closed}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: '1px solid #d1d5db',
                      borderRadius: '6px',
                      fontSize: '14px',
                      backgroundColor: operatingHours[key]?.closed ? '#f3f4f6' : 'white'
                    }}
                  />
                </div>

                {/* Closed Toggle */}
                <div style={{ textAlign: 'center' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '12px',
                    color: '#6b7280',
                    marginBottom: '4px'
                  }}>
                    Closed
                  </label>
                  <input
                    type="checkbox"
                    checked={operatingHours[key]?.closed || false}
                    onChange={(e) => handleDayChange(key, 'closed', e.target.checked)}
                    style={{
                      width: '16px',
                      height: '16px',
                      cursor: 'pointer'
                    }}
                  />
                </div>

                {/* Copy Button */}
                <div style={{ textAlign: 'center' }}>
                  <button
                    onClick={() => copyToAllDays(key)}
                    disabled={operatingHours[key]?.closed}
                    style={{
                      padding: '6px 12px',
                      backgroundColor: operatingHours[key]?.closed ? '#e5e7eb' : '#10b981',
                      color: operatingHours[key]?.closed ? '#9ca3af' : 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: operatingHours[key]?.closed ? 'not-allowed' : 'pointer',
                      fontSize: '12px',
                      fontWeight: '500'
                    }}
                    title="Copy this schedule to all days"
                  >
                    Copy All
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Preview */}
          <div style={{
            marginTop: '24px',
            padding: '16px',
            backgroundColor: '#f0f9f4',
            borderRadius: '8px',
            border: '1px solid #d1fae5'
          }}>
            <h4 style={{
              fontSize: '14px',
              fontWeight: '600',
              color: '#065f46',
              margin: '0 0 8px 0'
            }}>
              Schedule Preview
            </h4>
            <p style={{
              fontSize: '12px',
              color: '#047857',
              margin: 0,
              lineHeight: '1.5'
            }}>
              {days.map(({ key, label }) => {
                const hours = operatingHours[key];
                if (hours?.closed) {
                  return `${label}: Closed`;
                }
                return `${label}: ${hours?.open || '09:00'} - ${hours?.close || '18:00'}`;
              }).join(' • ')}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: '24px',
          borderTop: '1px solid #e5e7eb',
          display: 'flex',
          justifyContent: 'space-between',
          gap: '12px'
        }}>
          <button
            onClick={onCancel}
            disabled={isUpdating}
            style={{
              padding: '12px 24px',
              backgroundColor: 'white',
              color: '#374151',
              border: '2px solid #d1d5db',
              borderRadius: '8px',
              cursor: isUpdating ? 'not-allowed' : 'pointer',
              fontWeight: '600',
              fontSize: '14px',
              flex: 1
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isUpdating}
            style={{
              padding: '12px 24px',
              backgroundColor: isUpdating ? '#9ca3af' : '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: isUpdating ? 'not-allowed' : 'pointer',
              fontWeight: '600',
              fontSize: '14px',
              flex: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px'
            }}
          >
            {isUpdating ? (
              <>
                <div style={{
                  width: '16px',
                  height: '16px',
                  border: '2px solid transparent',
                  borderTop: '2px solid white',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite'
                }} />
                Saving...
              </>
            ) : (
              'Save Operating Hours'
            )}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default OperatingHoursEditor;