import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

const PhotoManagementSystem = ({ venueData, onUpdate, onCancel }) => {
  const [photos, setPhotos] = useState(venueData?.photos || []);
  const [isUpdating, setIsUpdating] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState(null);

  const maxPhotos = 10;
  const maxFileSize = 5 * 1024 * 1024; // 5MB

  // File to base64 conversion
  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = error => reject(error);
    });
  };

  const handleFileUpload = async (files) => {
    const fileArray = Array.from(files);
    
    // Check total photos limit
    if (photos.length + fileArray.length > maxPhotos) {
      alert(`You can only have up to ${maxPhotos} photos. You can add ${maxPhotos - photos.length} more.`);
      return;
    }

    const newPhotos = [];
    
    for (const file of fileArray) {
      // Check file size
      if (file.size > maxFileSize) {
        alert(`File ${file.name} is too large. Maximum size is 5MB.`);
        continue;
      }

      // Check file type
      if (!file.type.startsWith('image/')) {
        alert(`File ${file.name} is not an image.`);
        continue;
      }

      try {
        const base64 = await fileToBase64(file);
        newPhotos.push({
          id: Date.now() + Math.random(),
          name: file.name,
          data: base64,
          size: file.size,
          type: file.type,
          uploadedAt: new Date().toISOString()
        });
      } catch (error) {
        console.error('Error converting file to base64:', error);
        alert(`Failed to process ${file.name}`);
      }
    }

    setPhotos(prev => [...prev, ...newPhotos]);
  };

  const removePhoto = (photoId) => {
    setPhotos(prev => prev.filter(photo => photo.id !== photoId));
  };

  const movePhoto = (fromIndex, toIndex) => {
    const newPhotos = [...photos];
    const [movedPhoto] = newPhotos.splice(fromIndex, 1);
    newPhotos.splice(toIndex, 0, movedPhoto);
    setPhotos(newPhotos);
  };

  const setMainPhoto = (index) => {
    if (index === 0) return; // Already main photo
    movePhoto(index, 0);
  };

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== dropIndex) {
      movePhoto(draggedIndex, dropIndex);
    }
    setDraggedIndex(null);
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleSave = async () => {
    if (!venueData?.id) return;

    setIsUpdating(true);
    try {
      // Update main image URL to first photo
      const updateData = {
        photos: photos,
        imageUrl: photos.length > 0 ? photos[0].data : null,
        updatedAt: new Date()
      };

      await updateDoc(doc(db, 'venues', venueData.id), updateData);

      if (onUpdate) {
        onUpdate({ ...venueData, ...updateData });
      }

      alert('Photos updated successfully!');
    } catch (error) {
      console.error('Error updating photos:', error);
      alert('Failed to update photos. Please try again.');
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
        maxWidth: '900px',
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
            Manage Venue Photos
          </h2>
          <p style={{
            fontSize: '14px',
            color: '#6b7280',
            margin: 0
          }}>
            Upload and organize photos of your venue. The first photo will be your main image.
          </p>
        </div>

        {/* Upload Area */}
        <div style={{
          padding: '24px',
          borderBottom: '1px solid #e5e7eb'
        }}>
          <div style={{
            border: '2px dashed #d1d5db',
            borderRadius: '8px',
            padding: '24px',
            textAlign: 'center',
            backgroundColor: '#f9fafb'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>📷</div>
            <h3 style={{
              fontSize: '18px',
              fontWeight: '600',
              color: '#374151',
              margin: '0 0 8px 0'
            }}>
              Upload Venue Photos
            </h3>
            <p style={{
              fontSize: '14px',
              color: '#6b7280',
              margin: '0 0 16px 0'
            }}>
              Drag and drop photos here, or click to browse
            </p>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handleFileUpload(e.target.files)}
              style={{ display: 'none' }}
              id="photo-upload"
            />
            <label
              htmlFor="photo-upload"
              style={{
                display: 'inline-block',
                padding: '12px 24px',
                backgroundColor: '#3b82f6',
                color: 'white',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '14px'
              }}
            >
              Choose Photos
            </label>
            <p style={{
              fontSize: '12px',
              color: '#9ca3af',
              margin: '12px 0 0 0'
            }}>
              Maximum {maxPhotos} photos, 5MB each. JPG, PNG, WEBP supported.
            </p>
          </div>
        </div>

        {/* Photo Grid */}
        <div style={{ padding: '24px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '16px'
          }}>
            <h3 style={{
              fontSize: '18px',
              fontWeight: '600',
              color: '#374151',
              margin: 0
            }}>
              Your Photos ({photos.length}/{maxPhotos})
            </h3>
            {photos.length > 1 && (
              <p style={{
                fontSize: '12px',
                color: '#6b7280',
                margin: 0
              }}>
                Drag to reorder • First photo is your main image
              </p>
            )}
          </div>

          {photos.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '40px',
              backgroundColor: '#f9fafb',
              borderRadius: '8px',
              border: '2px dashed #d1d5db'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>🖼️</div>
              <h3 style={{ color: '#6b7280', margin: '0 0 8px 0' }}>No photos uploaded</h3>
              <p style={{ color: '#9ca3af', margin: 0 }}>
                Upload photos to showcase your venue to potential customers
              </p>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
              gap: '16px'
            }}>
              {photos.map((photo, index) => (
                <div
                  key={photo.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, index)}
                  style={{
                    position: 'relative',
                    border: '2px solid #e5e7eb',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    backgroundColor: 'white',
                    cursor: 'move',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = '0 8px 25px rgba(0,0,0,0.1)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  {/* Main Photo Badge */}
                  {index === 0 && (
                    <div style={{
                      position: 'absolute',
                      top: '8px',
                      left: '8px',
                      backgroundColor: '#10b981',
                      color: 'white',
                      padding: '4px 8px',
                      borderRadius: '12px',
                      fontSize: '10px',
                      fontWeight: '600',
                      zIndex: 2
                    }}>
                      MAIN PHOTO
                    </div>
                  )}

                  {/* Delete Button */}
                  <button
                    onClick={() => removePhoto(photo.id)}
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      backgroundColor: '#ef4444',
                      color: 'white',
                      border: 'none',
                      borderRadius: '50%',
                      width: '28px',
                      height: '28px',
                      cursor: 'pointer',
                      fontSize: '16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      zIndex: 2
                    }}
                  >
                    ×
                  </button>

                  {/* Photo */}
                  <img
                    src={photo.data}
                    alt={photo.name}
                    style={{
                      width: '100%',
                      height: '150px',
                      objectFit: 'cover'
                    }}
                  />

                  {/* Photo Info */}
                  <div style={{ padding: '12px' }}>
                    <p style={{
                      margin: '0 0 4px 0',
                      fontSize: '12px',
                      fontWeight: '600',
                      color: '#374151',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}>
                      {photo.name}
                    </p>
                    <p style={{
                      margin: 0,
                      fontSize: '10px',
                      color: '#9ca3af'
                    }}>
                      {formatFileSize(photo.size)}
                    </p>
                  </div>

                  {/* Set as Main Button */}
                  {index !== 0 && (
                    <button
                      onClick={() => setMainPhoto(index)}
                      style={{
                        position: 'absolute',
                        bottom: '8px',
                        left: '8px',
                        right: '8px',
                        padding: '6px',
                        backgroundColor: 'rgba(59, 130, 246, 0.9)',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '10px',
                        fontWeight: '600'
                      }}
                    >
                      SET AS MAIN
                    </button>
                  )}
                </div>
              ))}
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
                Saving Photos...
              </>
            ) : (
              'Save Photos'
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

export default PhotoManagementSystem;