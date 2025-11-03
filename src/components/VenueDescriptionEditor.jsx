import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

const VenueDescriptionEditor = ({ venueData, onUpdate, onCancel }) => {
  const [description, setDescription] = useState(venueData?.description || '');
  const [isUpdating, setIsUpdating] = useState(false);
  const [charCount, setCharCount] = useState(venueData?.description?.length || 0);

  const maxChars = 1000;

  const handleDescriptionChange = (e) => {
    const newDescription = e.target.value;
    if (newDescription.length <= maxChars) {
      setDescription(newDescription);
      setCharCount(newDescription.length);
    }
  };

  const insertTemplate = (template) => {
    const templates = {
      facilities: '\n\nFacilities:\n• Modern courts with professional flooring\n• Changing rooms and showers\n• Equipment rental available\n• Parking spaces\n• Air-conditioned indoor courts',
      location: '\n\nLocation & Access:\n• Easily accessible by public transport\n• Ample parking space\n• Located in the heart of the city\n• Near restaurants and shopping areas',
      booking: '\n\nBooking Information:\n• Online booking available 24/7\n• Flexible cancellation policy\n• Group discounts available\n• Corporate bookings welcome\n• Equipment rental on-site',
      rules: '\n\nFacility Rules:\n• Proper sports attire required\n• No outside food or drinks\n• Respect other players and facilities\n• Clean up after use\n• Follow safety guidelines'
    };

    setDescription(prev => {
      const newDesc = prev + templates[template];
      setCharCount(newDesc.length);
      return newDesc.length <= maxChars ? newDesc : prev;
    });
  };

  const handleSave = async () => {
    if (!venueData?.id) return;

    setIsUpdating(true);
    try {
      await updateDoc(doc(db, 'venues', venueData.id), {
        description: description.trim(),
        updatedAt: new Date()
      });

      if (onUpdate) {
        onUpdate({ ...venueData, description: description.trim() });
      }

      alert('Venue description updated successfully!');
    } catch (error) {
      console.error('Error updating description:', error);
      alert('Failed to update description. Please try again.');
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
        maxWidth: '800px',
        width: '100%',
        maxHeight: '90vh',
        overflow: 'auto'
      }}>

        {/* Description Editor */}
        <div style={{ padding: '24px' }}>
          <div style={{ marginBottom: '16px' }}>
            <label style={{
              display: 'block',
              fontSize: '14px',
              fontWeight: '600',
              color: '#374151',
              marginBottom: '8px'
            }}>
              Venue Description
            </label>
            <textarea
              value={description}
              onChange={handleDescriptionChange}
              placeholder="Describe your venue, its facilities, location, and what makes it special for sports enthusiasts..."
              style={{
                width: '100%',
                minHeight: '300px',
                padding: '16px',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
                fontSize: '14px',
                lineHeight: '1.6',
                resize: 'vertical',
                outline: 'none',
                boxSizing: 'border-box',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
              }}
              onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
              onBlur={(e) => e.target.style.borderColor = '#e5e7eb'}
            />
          </div>

          {/* Character Counter */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px'
          }}>
            <p style={{
              fontSize: '12px',
              color: charCount > maxChars * 0.9 ? '#ef4444' : '#6b7280',
              margin: 0
            }}>
              {charCount}/{maxChars} characters
            </p>
            <button
              onClick={() => {
                setDescription('');
                setCharCount(0);
              }}
              style={{
                padding: '4px 8px',
                backgroundColor: '#ef4444',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '12px',
                fontWeight: '500'
              }}
            >
              Clear All
            </button>
          </div>

          {/* Preview */}
          {description && (
            <div style={{
              padding: '16px',
              backgroundColor: '#f9fafb',
              borderRadius: '8px',
              border: '1px solid #e5e7eb'
            }}>
              <h4 style={{
                fontSize: '14px',
                fontWeight: '600',
                color: '#374151',
                margin: '0 0 8px 0'
              }}>
                Preview
              </h4>
              <div style={{
                fontSize: '14px',
                color: '#4b5563',
                lineHeight: '1.6',
                whiteSpace: 'pre-wrap'
              }}>
                {description}
              </div>
            </div>
          )}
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
            disabled={isUpdating || charCount === 0}
            style={{
              padding: '12px 24px',
              backgroundColor: isUpdating || charCount === 0 ? '#9ca3af' : '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: isUpdating || charCount === 0 ? 'not-allowed' : 'pointer',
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
              'Save Description'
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

export default VenueDescriptionEditor;