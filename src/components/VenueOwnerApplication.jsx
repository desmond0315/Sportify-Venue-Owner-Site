import React, { useState } from 'react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

const VenueOwnerApplication = () => {
  const [otherSport, setOtherSport] = useState('');
  const [otherAmenity, setOtherAmenity] = useState('');
  const [formData, setFormData] = useState({
    // Owner Details
    ownerName: '',
    email: '',
    phone: '',
    
    // Venue Details
    venueName: '',
    venueAddress: '',
    venueCity: '',
    venueState: '',
    venuePostalCode: '',
    venueDescription: '',
    operatingHours: {
      monday: { open: '', close: '', closed: false },
      tuesday: { open: '', close: '', closed: false },
      wednesday: { open: '', close: '', closed: false },
      thursday: { open: '', close: '', closed: false },
      friday: { open: '', close: '', closed: false },
      saturday: { open: '', close: '', closed: false },
      sunday: { open: '', close: '', closed: false }
    },
    sportsOffered: [],
    amenities: [],
    courts: [], // Changed from totalCourts and pricePerHour
    
    // Documents
    businessLicense: null,
    ownershipProof: null,
    venuePhotos: [],
    
    // Additional Info
    additionalNotes: ''
  });

  // New state for court input
  const [courtInput, setCourtInput] = useState({
    courtName: '',
    courtType: 'Indoor',
    pricePerHour: ''
  });

  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [errors, setErrors] = useState({});

  const sportsOptions = [
    'Badminton', 'Football', 'Basketball', 'Tennis', 'Volleyball', 
    'Futsal', 'Squash', 'Table Tennis', 'Swimming', 'Gym/Fitness'
  ];

  const amenitiesOptions = [
    'Parking', 'Changing Rooms', 'Showers', 'Lockers', 'Cafeteria', 
    'Equipment Rental', 'Air Conditioning', 'WiFi', 'First Aid', 
    'Spectator Seating', 'Sound System', 'CCTV'
  ];

  const courtTypes = ['Indoor', 'Outdoor', 'Covered', 'Semi-Indoor'];

  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = error => reject(error);
    });
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: null
      }));
    }
  };

  const handleOperatingHoursChange = (day, field, value) => {
    setFormData(prev => ({
      ...prev,
      operatingHours: {
        ...prev.operatingHours,
        [day]: {
          ...prev.operatingHours[day],
          [field]: value
        }
      }
    }));
  };

  const handleAddCourt = () => {
    if (!courtInput.courtName.trim()) {
      alert('Please enter a court name');
      return;
    }
    if (!courtInput.pricePerHour || courtInput.pricePerHour < 1) {
      alert('Please enter a valid price per hour');
      return;
    }

    const newCourt = {
      id: Date.now().toString(),
      courtName: courtInput.courtName.trim(),
      courtType: courtInput.courtType,
      pricePerHour: parseInt(courtInput.pricePerHour)
    };

    setFormData(prev => ({
      ...prev,
      courts: [...prev.courts, newCourt]
    }));

    setCourtInput({
      courtName: '',
      courtType: 'Indoor',
      pricePerHour: ''
    });

    // Clear courts error if exists
    if (errors.courts) {
      setErrors(prev => ({
        ...prev,
        courts: null
      }));
    }
  };

  const handleRemoveCourt = (courtId) => {
    setFormData(prev => ({
      ...prev,
      courts: prev.courts.filter(court => court.id !== courtId)
    }));
  };

  const handleFileUpload = async (field, file, isMultiple = false) => {
    try {
      const base64 = await fileToBase64(file);
      
      if (isMultiple) {
        setFormData(prev => ({
          ...prev,
          [field]: [...prev[field], {
            name: file.name,
            data: base64,
            size: file.size,
            type: file.type
          }]
        }));
      } else {
        setFormData(prev => ({
          ...prev,
          [field]: {
            name: file.name,
            data: base64,
            size: file.size,
            type: file.type
          }
        }));
      }
    } catch (error) {
      console.error('File upload error:', error);
      alert('Error uploading file. Please try again.');
    }
  };

  const handleAddOtherSport = () => {
    if (otherSport.trim() && !formData.sportsOffered.includes(otherSport.trim())) {
      setFormData(prev => ({
        ...prev,
        sportsOffered: [...prev.sportsOffered, otherSport.trim()]
      }));
      setOtherSport('');
    }
  };

  const handleAddOtherAmenity = () => {
    if (otherAmenity.trim() && !formData.amenities.includes(otherAmenity.trim())) {
      setFormData(prev => ({
        ...prev,
        amenities: [...prev.amenities, otherAmenity.trim()]
      }));
      setOtherAmenity('');
    }
  };

  const removePhoto = (index) => {
    setFormData(prev => ({
      ...prev,
      venuePhotos: prev.venuePhotos.filter((_, i) => i !== index)
    }));
  };

  const validateStep = (step) => {
    const newErrors = {};

    if (step === 1) {
      if (!formData.ownerName.trim()) newErrors.ownerName = 'Owner name is required';
      if (!formData.email.trim()) newErrors.email = 'Email is required';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email format';
      if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    }

    if (step === 2) {
      if (!formData.venueName.trim()) newErrors.venueName = 'Venue name is required';
      if (!formData.venueAddress.trim()) newErrors.venueAddress = 'Venue address is required';
      if (!formData.venueCity.trim()) newErrors.venueCity = 'City is required';
      if (!formData.venueState.trim()) newErrors.venueState = 'State is required';
      if (!formData.venuePostalCode.trim()) newErrors.venuePostalCode = 'Postal code is required';
      if (!formData.venueDescription.trim()) newErrors.venueDescription = 'Venue description is required';
      if (formData.sportsOffered.length === 0) newErrors.sportsOffered = 'Please select at least one sport';
      if (formData.courts.length === 0) newErrors.courts = 'Please add at least one court';
    }

    if (step === 3) {
      if (!formData.businessLicense) newErrors.businessLicense = 'Business license is required';
      if (!formData.ownershipProof) newErrors.ownershipProof = 'Proof of ownership is required';
      if (formData.venuePhotos.length === 0) newErrors.venuePhotos = 'At least one venue photo is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const nextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const prevStep = () => {
    setCurrentStep(prev => prev - 1);
  };

  const handleSubmit = async () => {
    if (!validateStep(3)) return;

    setIsSubmitting(true);

    try {
      // Calculate minimum price and total courts
      const totalCourts = formData.courts.length;
      const minPrice = Math.min(...formData.courts.map(court => court.pricePerHour));

      const applicationData = {
        ownerName: formData.ownerName.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        venueName: formData.venueName.trim(),
        venueAddress: formData.venueAddress.trim(),
        venueCity: formData.venueCity.trim(),
        venueState: formData.venueState.trim(),
        venuePostalCode: formData.venuePostalCode.trim(),
        venueDescription: formData.venueDescription.trim(),
        operatingHours: formData.operatingHours,
        sportsOffered: formData.sportsOffered,
        amenities: formData.amenities,
        courts: formData.courts, // Send full court details
        totalCourts: totalCourts,
        pricePerHour: minPrice, // Minimum price for display
        businessLicenseBase64: formData.businessLicense.data,
        businessLicenseFileName: formData.businessLicense.name,
        ownershipProofBase64: formData.ownershipProof.data,
        ownershipProofFileName: formData.ownershipProof.name,
        venuePhotos: formData.venuePhotos.map(photo => ({
          data: photo.data,
          name: photo.name
        })),
        additionalNotes: formData.additionalNotes.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, 'venue_applications'), applicationData);
      console.log('Application submitted with ID:', docRef.id);

      setSubmitSuccess(true);
    } catch (error) {
      console.error('Submission error:', error);
      alert('Error submitting application. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitSuccess) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f7fafc',
        padding: '20px'
      }}>
        <div style={{
          backgroundColor: 'white',
          padding: '48px',
          borderRadius: '16px',
          boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
          textAlign: 'center',
          maxWidth: '500px',
          width: '100%'
        }}>
          <div style={{
            width: '80px',
            height: '80px',
            backgroundColor: '#10b981',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 24px',
            color: 'white',
            fontSize: '36px'
          }}>
            ✓
          </div>
          <h2 style={{ color: '#1f2937', marginBottom: '16px' }}>Application Submitted!</h2>
          <p style={{ color: '#6b7280', marginBottom: '24px', lineHeight: '1.6' }}>
            Thank you for submitting your venue application. We have received your application 
            and will review it within 3-5 business days. You will receive an email notification 
            with the approval status.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: '12px 24px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600'
            }}
          >
            Submit Another Application
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#f7fafc',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        padding: '24px 0',
        textAlign: 'center'
      }}>
        <h1 style={{ fontSize: '32px', fontWeight: 'bold', margin: '0 0 8px 0' }}>
          Venue Owner Application
        </h1>
        <p style={{ fontSize: '16px', opacity: 0.9, margin: 0 }}>
          Join Sportify as a venue partner
        </p>
      </div>

      {/* Progress Bar */}
      <div style={{
        backgroundColor: 'white',
        padding: '24px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}>
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
            {[1, 2, 3].map(step => (
              <div key={step} style={{
                display: 'flex',
                alignItems: 'center',
                flex: 1
              }}>
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: currentStep >= step ? '#10b981' : '#e5e7eb',
                  color: currentStep >= step ? 'white' : '#6b7280',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold',
                  fontSize: '14px'
                }}>
                  {step}
                </div>
                <span style={{
                  marginLeft: '12px',
                  fontSize: '14px',
                  color: currentStep >= step ? '#10b981' : '#6b7280',
                  fontWeight: currentStep === step ? '600' : '400'
                }}>
                  {step === 1 ? 'Owner Details' : step === 2 ? 'Venue Information' : 'Documents'}
                </span>
                {step < 3 && (
                  <div style={{
                    flex: 1,
                    height: '2px',
                    backgroundColor: currentStep > step ? '#10b981' : '#e5e7eb',
                    marginLeft: '16px'
                  }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Form Content */}
      <div style={{ padding: '32px 24px' }}>
        <div style={{
          maxWidth: '800px',
          margin: '0 auto',
          backgroundColor: 'white',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          padding: '32px'
        }}>
          {/* Step 1: Owner Details */}
          {currentStep === 1 && (
            <div>
              <h2 style={{ marginBottom: '24px', color: '#1f2937' }}>Owner Information</h2>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={formData.ownerName}
                    onChange={(e) => handleInputChange('ownerName', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: `2px solid ${errors.ownerName ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '8px',
                      fontSize: '16px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Enter your full name"
                  />
                  {errors.ownerName && (
                    <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                      {errors.ownerName}
                    </p>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: `2px solid ${errors.email ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '8px',
                      fontSize: '16px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Enter your email address"
                  />
                  {errors.email && (
                    <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handleInputChange('phone', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: `2px solid ${errors.phone ? '#ef4444' : '#e5e7eb'}`,
                      borderRadius: '8px',
                      fontSize: '16px',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    placeholder="Enter your phone number"
                  />
                  {errors.phone && (
                    <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                      {errors.phone}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Venue Information */}
          {currentStep === 2 && (
            <div>
              <h2 style={{ marginBottom: '24px', color: '#1f2937' }}>Venue Information</h2>
              
              {/* Basic Venue Details */}
              <div style={{ marginBottom: '32px' }}>
                <h3 style={{ marginBottom: '16px', color: '#374151' }}>Basic Details</h3>
                <div style={{ display: 'grid', gap: '24px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                      Venue Name *
                    </label>
                    <input
                      type="text"
                      value={formData.venueName}
                      onChange={(e) => handleInputChange('venueName', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px',
                        border: `2px solid ${errors.venueName ? '#ef4444' : '#e5e7eb'}`,
                        borderRadius: '8px',
                        fontSize: '16px',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                      placeholder="Enter venue name"
                    />
                    {errors.venueName && (
                      <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                        {errors.venueName}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Courts Management - NEW SECTION */}
              <div style={{ marginBottom: '32px' }}>
                <h3 style={{ marginBottom: '16px', color: '#374151' }}>Court Management *</h3>
                
                {/* Add Court Form */}
                <div style={{
                  padding: '20px',
                  backgroundColor: '#f9fafb',
                  borderRadius: '12px',
                  border: `2px solid ${errors.courts ? '#ef4444' : '#e5e7eb'}`,
                  marginBottom: '16px'
                }}>
                  <h4 style={{ margin: '0 0 16px 0', fontSize: '15px', fontWeight: '600', color: '#374151' }}>
                    Add Court
                  </h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '12px', alignItems: 'end' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500', color: '#6b7280' }}>
                        Court Name
                      </label>
                      <input
                        type="text"
                        value={courtInput.courtName}
                        onChange={(e) => setCourtInput(prev => ({ ...prev, courtName: e.target.value }))}
                        style={{
                          width: '100%',
                          padding: '10px',
                          border: '1px solid #d1d5db',
                          borderRadius: '6px',
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                        placeholder="e.g., Court A, Main Court"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500', color: '#6b7280' }}>
                        Type
                      </label>
                      <select
                        value={courtInput.courtType}
                        onChange={(e) => setCourtInput(prev => ({ ...prev, courtType: e.target.value }))}
                        style={{
                          width: '100%',
                          padding: '10px',
                          border: '1px solid #d1d5db',
                          borderRadius: '6px',
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                          backgroundColor: 'white'
                        }}
                      >
                        {courtTypes.map(type => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '500', color: '#6b7280' }}>
                        Price/Hour (RM)
                      </label>
                      <input
                        type="number"
                        value={courtInput.pricePerHour}
                        onChange={(e) => setCourtInput(prev => ({ ...prev, pricePerHour: e.target.value }))}
                        style={{
                          width: '100%',
                          padding: '10px',
                          border: '1px solid #d1d5db',
                          borderRadius: '6px',
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                        placeholder="50"
                        min="1"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddCourt}
                      style={{
                        padding: '10px 20px',
                        backgroundColor: '#3b82f6',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: '500',
                        fontSize: '14px',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      Add Court
                    </button>
                  </div>
                </div>

                {/* Display Added Courts */}
                {formData.courts.length > 0 ? (
                  <div>
                    <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: '600', color: '#374151' }}>
                      Added Courts ({formData.courts.length})
                    </h4>
                    <div style={{ display: 'grid', gap: '12px' }}>
                      {formData.courts.map((court) => (
                        <div key={court.id} style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '16px',
                          backgroundColor: 'white',
                          border: '1px solid #e5e7eb',
                          borderRadius: '8px'
                        }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
                              <span style={{ fontWeight: '600', color: '#1f2937', fontSize: '15px' }}>
                                {court.courtName}
                              </span>
                              <span style={{
                                padding: '2px 10px',
                                backgroundColor: court.courtType === 'Indoor' ? '#dbeafe' : court.courtType === 'Outdoor' ? '#fef3c7' : '#f3e8ff',
                                color: court.courtType === 'Indoor' ? '#1e40af' : court.courtType === 'Outdoor' ? '#92400e' : '#6b21a8',
                                borderRadius: '12px',
                                fontSize: '12px',
                                fontWeight: '500'
                              }}>
                                {court.courtType}
                              </span>
                            </div>
                            <span style={{ color: '#10b981', fontWeight: '600', fontSize: '14px' }}>
                              RM {court.pricePerHour}/hour
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCourt(court.id)}
                            style={{
                              padding: '6px 12px',
                              backgroundColor: '#fef2f2',
                              color: '#ef4444',
                              border: '1px solid #fecaca',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '500'
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div style={{
                    padding: '24px',
                    textAlign: 'center',
                    backgroundColor: '#fef2f2',
                    border: '2px dashed #fecaca',
                    borderRadius: '8px'
                  }}>
                    <p style={{ color: '#ef4444', margin: 0, fontSize: '14px', fontWeight: '500' }}>
                      No courts added yet. Please add at least one court.
                    </p>
                  </div>
                )}

                {errors.courts && (
                  <p style={{ color: '#ef4444', fontSize: '14px', margin: '8px 0 0 0' }}>
                    {errors.courts}
                  </p>
                )}
              </div>

              {/* Address */}
              <div style={{ marginBottom: '32px' }}>
                <h3 style={{ marginBottom: '16px', color: '#374151' }}>Address</h3>
                <div style={{ display: 'grid', gap: '16px' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                      Street Address *
                    </label>
                    <input
                      type="text"
                      value={formData.venueAddress}
                      onChange={(e) => handleInputChange('venueAddress', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px',
                        border: `2px solid ${errors.venueAddress ? '#ef4444' : '#e5e7eb'}`,
                        borderRadius: '8px',
                        fontSize: '16px',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                      placeholder="Enter street address"
                    />
                    {errors.venueAddress && (
                      <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                        {errors.venueAddress}
                      </p>
                    )}
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 200px', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                        City *
                      </label>
                      <input
                        type="text"
                        value={formData.venueCity}
                        onChange={(e) => handleInputChange('venueCity', e.target.value)}
                        style={{
                          width: '100%',
                          padding: '12px',
                          border: `2px solid ${errors.venueCity ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '16px',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                        placeholder="City"
                      />
                      {errors.venueCity && (
                        <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                          {errors.venueCity}
                        </p>
                      )}
                    </div>
                    
                    <div>
                      <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                        State *
                      </label>
                      <input
                        type="text"
                        value={formData.venueState}
                        onChange={(e) => handleInputChange('venueState', e.target.value)}
                        style={{
                          width: '100%',
                          padding: '12px',
                          border: `2px solid ${errors.venueState ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '16px',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                        placeholder="State"
                      />
                      {errors.venueState && (
                        <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                          {errors.venueState}
                        </p>
                      )}
                    </div>
                    
                    <div>
                      <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                        Postal Code *
                      </label>
                      <input
                        type="text"
                        value={formData.venuePostalCode}
                        onChange={(e) => handleInputChange('venuePostalCode', e.target.value)}
                        style={{
                          width: '100%',
                          padding: '12px',
                          border: `2px solid ${errors.venuePostalCode ? '#ef4444' : '#e5e7eb'}`,
                          borderRadius: '8px',
                          fontSize: '16px',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                        placeholder="Postal Code"
                      />
                      {errors.venuePostalCode && (
                        <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                          {errors.venuePostalCode}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div style={{ marginBottom: '32px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Venue Description *
                </label>
                <textarea
                  value={formData.venueDescription}
                  onChange={(e) => handleInputChange('venueDescription', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px',
                    border: `2px solid ${errors.venueDescription ? '#ef4444' : '#e5e7eb'}`,
                    borderRadius: '8px',
                    fontSize: '16px',
                    outline: 'none',
                    minHeight: '100px',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                  placeholder="Describe your venue, facilities, and what makes it special..."
                />
                {errors.venueDescription && (
                  <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                    {errors.venueDescription}
                  </p>
                )}
              </div>

              {/* Sports Offered */}
              <div style={{ marginBottom: '32px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Sports Offered *
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '12px' }}>
                  {sportsOptions.map(sport => (
                    <label key={sport} style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '12px',
                      border: '2px solid #e5e7eb',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      backgroundColor: formData.sportsOffered.includes(sport) ? '#fef3e2' : 'white',
                      borderColor: formData.sportsOffered.includes(sport) ? '#ff8a50' : '#e5e7eb'
                    }}>
                      <input
                        type="checkbox"
                        checked={formData.sportsOffered.includes(sport)}
                        onChange={(e) => {
                          const sports = e.target.checked 
                            ? [...formData.sportsOffered, sport]
                            : formData.sportsOffered.filter(s => s !== sport);
                          handleInputChange('sportsOffered', sports);
                        }}
                        style={{ marginRight: '8px' }}
                      />
                      {sport}
                    </label>
                  ))}
                </div>
                
                {/* Others Input for Sports */}
                <div style={{ 
                  padding: '16px', 
                  backgroundColor: '#f9fafb', 
                  borderRadius: '8px', 
                  border: '2px dashed #d1d5db' 
                }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151', fontSize: '14px' }}>
                    Other Sport (Not Listed Above)
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      value={otherSport}
                      onChange={(e) => setOtherSport(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddOtherSport();
                        }
                      }}
                      style={{
                        flex: 1,
                        padding: '10px',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                        fontSize: '14px',
                        outline: 'none'
                      }}
                      placeholder="Type sport name and click Add"
                    />
                    <button
                      type="button"
                      onClick={handleAddOtherSport}
                      style={{
                        padding: '10px 20px',
                        backgroundColor: '#10b981',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: '500',
                        fontSize: '14px'
                      }}
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Display Added Custom Sports */}
                {formData.sportsOffered.filter(s => !sportsOptions.includes(s)).length > 0 && (
                  <div style={{ marginTop: '12px' }}>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500', color: '#6b7280', fontSize: '13px' }}>
                      Custom Sports Added:
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {formData.sportsOffered.filter(s => !sportsOptions.includes(s)).map((sport, index) => (
                        <div key={index} style={{
                          padding: '6px 12px',
                          backgroundColor: '#dcfce7',
                          color: '#166534',
                          borderRadius: '16px',
                          fontSize: '13px',
                          fontWeight: '500',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}>
                          {sport}
                          <button
                            type="button"
                            onClick={() => {
                              handleInputChange('sportsOffered', formData.sportsOffered.filter(s => s !== sport));
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#166534',
                              cursor: 'pointer',
                              fontSize: '16px',
                              padding: '0',
                              marginLeft: '4px'
                            }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {errors.sportsOffered && (
                  <p style={{ color: '#ef4444', fontSize: '14px', margin: '8px 0 0 0' }}>
                    {errors.sportsOffered}
                  </p>
                )}
              </div>

              {/* Amenities */}
              <div style={{ marginBottom: '32px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Available Amenities
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginBottom: '12px' }}>
                  {amenitiesOptions.map(amenity => (
                    <label key={amenity} style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '12px',
                      border: '2px solid #e5e7eb',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      backgroundColor: formData.amenities.includes(amenity) ? '#fef3e2' : 'white',
                      borderColor: formData.amenities.includes(amenity) ? '#ff8a50' : '#e5e7eb'
                    }}>
                      <input
                        type="checkbox"
                        checked={formData.amenities.includes(amenity)}
                        onChange={(e) => {
                          const amenities = e.target.checked 
                            ? [...formData.amenities, amenity]
                            : formData.amenities.filter(a => a !== amenity);
                          handleInputChange('amenities', amenities);
                        }}
                        style={{ marginRight: '8px' }}
                      />
                      {amenity}
                    </label>
                  ))}
                </div>
                
                {/* Others Input for Amenities */}
                <div style={{ 
                  padding: '16px', 
                  backgroundColor: '#f9fafb', 
                  borderRadius: '8px', 
                  border: '2px dashed #d1d5db' 
                }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151', fontSize: '14px' }}>
                    Other Amenity (Not Listed Above)
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      value={otherAmenity}
                      onChange={(e) => setOtherAmenity(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddOtherAmenity();
                        }
                      }}
                      style={{
                        flex: 1,
                        padding: '10px',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                        fontSize: '14px',
                        outline: 'none'
                      }}
                      placeholder="Type amenity name and click Add"
                    />
                    <button
                      type="button"
                      onClick={handleAddOtherAmenity}
                      style={{
                        padding: '10px 20px',
                        backgroundColor: '#10b981',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontWeight: '500',
                        fontSize: '14px'
                      }}
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Display Added Custom Amenities */}
                {formData.amenities.filter(a => !amenitiesOptions.includes(a)).length > 0 && (
                  <div style={{ marginTop: '12px' }}>
                    <label style={{ display: 'block', marginBottom: '8px', fontWeight: '500', color: '#6b7280', fontSize: '13px' }}>
                      Custom Amenities Added:
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {formData.amenities.filter(a => !amenitiesOptions.includes(a)).map((amenity, index) => (
                        <div key={index} style={{
                          padding: '6px 12px',
                          backgroundColor: '#f3e8ff',
                          color: '#6b21a8',
                          borderRadius: '16px',
                          fontSize: '13px',
                          fontWeight: '500',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}>
                          {amenity}
                          <button
                            type="button"
                            onClick={() => {
                              handleInputChange('amenities', formData.amenities.filter(a => a !== amenity));
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#6b21a8',
                              cursor: 'pointer',
                              fontSize: '16px',
                              padding: '0',
                              marginLeft: '4px'
                            }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Operating Hours */}
              <div>
                <h3 style={{ marginBottom: '16px', color: '#374151' }}>Operating Hours</h3>
                <div style={{ display: 'grid', gap: '12px' }}>
                  {Object.keys(formData.operatingHours).map(day => (
                    <div key={day} style={{
                      display: 'grid',
                      gridTemplateColumns: '120px 1fr 1fr auto',
                      gap: '12px',
                      alignItems: 'center',
                      padding: '12px',
                      backgroundColor: '#f9fafb',
                      borderRadius: '8px'
                    }}>
                      <label style={{ fontWeight: '500', color: '#374151', textTransform: 'capitalize' }}>
                        {day}
                      </label>
                      <input
                        type="time"
                        value={formData.operatingHours[day].open}
                        onChange={(e) => handleOperatingHoursChange(day, 'open', e.target.value)}
                        disabled={formData.operatingHours[day].closed}
                        style={{
                          padding: '8px',
                          border: '1px solid #d1d5db',
                          borderRadius: '6px',
                          fontSize: '14px',
                          backgroundColor: formData.operatingHours[day].closed ? '#f3f4f6' : 'white'
                        }}
                      />
                      <input
                        type="time"
                        value={formData.operatingHours[day].close}
                        onChange={(e) => handleOperatingHoursChange(day, 'close', e.target.value)}
                        disabled={formData.operatingHours[day].closed}
                        style={{
                          padding: '8px',
                          border: '1px solid #d1d5db',
                          borderRadius: '6px',
                          fontSize: '14px',
                          backgroundColor: formData.operatingHours[day].closed ? '#f3f4f6' : 'white'
                        }}
                      />
                      <label style={{ display: 'flex', alignItems: 'center', fontSize: '14px' }}>
                        <input
                          type="checkbox"
                          checked={formData.operatingHours[day].closed}
                          onChange={(e) => handleOperatingHoursChange(day, 'closed', e.target.checked)}
                          style={{ marginRight: '6px' }}
                        />
                        Closed
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 3 continues with documents - keeping it the same as your original code */}
          {currentStep === 3 && (
            <div>
              <h2 style={{ marginBottom: '24px', color: '#1f2937' }}>Required Documents</h2>
              
              {/* Business License */}
              <div style={{ marginBottom: '32px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Business License *
                </label>
                <div style={{
                  border: `2px dashed ${errors.businessLicense ? '#ef4444' : '#d1d5db'}`,
                  borderRadius: '8px',
                  padding: '24px',
                  textAlign: 'center',
                  backgroundColor: '#f9fafb'
                }}>
                  {formData.businessLicense ? (
                    <div>
                      <p style={{ color: '#10b981', marginBottom: '8px' }}>
                        ✓ {formData.businessLicense.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleInputChange('businessLicense', null)}
                        style={{
                          padding: '6px 12px',
                          backgroundColor: '#ef4444',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '14px'
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div>
                      <p style={{ marginBottom: '12px', color: '#6b7280' }}>
                        Upload your business license document
                      </p>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => {
                          if (e.target.files[0]) {
                            handleFileUpload('businessLicense', e.target.files[0]);
                          }
                        }}
                        style={{ display: 'none' }}
                        id="businessLicense"
                      />
                      <label
                        htmlFor="businessLicense"
                        style={{
                          display: 'inline-block',
                          padding: '12px 24px',
                          backgroundColor: '#3b82f6',
                          color: 'white',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontWeight: '600'
                        }}
                      >
                        Choose File
                      </label>
                    </div>
                  )}
                </div>
                {errors.businessLicense && (
                  <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                    {errors.businessLicense}
                  </p>
                )}
              </div>

              {/* Ownership Proof */}
              <div style={{ marginBottom: '32px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Proof of Ownership/Lease Agreement *
                </label>
                <div style={{
                  border: `2px dashed ${errors.ownershipProof ? '#ef4444' : '#d1d5db'}`,
                  borderRadius: '8px',
                  padding: '24px',
                  textAlign: 'center',
                  backgroundColor: '#f9fafb'
                }}>
                  {formData.ownershipProof ? (
                    <div>
                      <p style={{ color: '#10b981', marginBottom: '8px' }}>
                        ✓ {formData.ownershipProof.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleInputChange('ownershipProof', null)}
                        style={{
                          padding: '6px 12px',
                          backgroundColor: '#ef4444',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '14px'
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div>
                      <p style={{ marginBottom: '12px', color: '#6b7280' }}>
                        Upload proof of venue ownership or lease agreement
                      </p>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => {
                          if (e.target.files[0]) {
                            handleFileUpload('ownershipProof', e.target.files[0]);
                          }
                        }}
                        style={{ display: 'none' }}
                        id="ownershipProof"
                      />
                      <label
                        htmlFor="ownershipProof"
                        style={{
                          display: 'inline-block',
                          padding: '12px 24px',
                          backgroundColor: '#3b82f6',
                          color: 'white',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontWeight: '600'
                        }}
                      >
                        Choose File
                      </label>
                    </div>
                  )}
                </div>
                {errors.ownershipProof && (
                  <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                    {errors.ownershipProof}
                  </p>
                )}
              </div>

              {/* Venue Photos */}
              <div style={{ marginBottom: '32px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Venue Photos * (At least 1 photo required)
                </label>
                <div style={{
                  border: `2px dashed ${errors.venuePhotos ? '#ef4444' : '#d1d5db'}`,
                  borderRadius: '8px',
                  padding: '24px',
                  textAlign: 'center',
                  backgroundColor: '#f9fafb'
                }}>
                  <p style={{ marginBottom: '12px', color: '#6b7280' }}>
                    Upload photos of your venue (interior, exterior, courts, facilities)
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      Array.from(e.target.files).forEach(file => {
                        handleFileUpload('venuePhotos', file, true);
                      });
                      e.target.value = '';
                    }}
                    style={{ display: 'none' }}
                    id="venuePhotos"
                  />
                  <label
                    htmlFor="venuePhotos"
                    style={{
                      display: 'inline-block',
                      padding: '12px 24px',
                      backgroundColor: '#3b82f6',
                      color: 'white',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '600'
                    }}
                  >
                    Add Photos
                  </label>
                </div>
                
                {/* Photo Preview */}
                {formData.venuePhotos.length > 0 && (
                  <div style={{
                    marginTop: '16px',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                    gap: '12px'
                  }}>
                    {formData.venuePhotos.map((photo, index) => (
                      <div key={index} style={{
                        position: 'relative',
                        border: '2px solid #e5e7eb',
                        borderRadius: '8px',
                        overflow: 'hidden'
                      }}>
                        <img
                          src={photo.data}
                          alt={`Venue ${index + 1}`}
                          style={{
                            width: '100%',
                            height: '120px',
                            objectFit: 'cover'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(index)}
                          style={{
                            position: 'absolute',
                            top: '4px',
                            right: '4px',
                            backgroundColor: '#ef4444',
                            color: 'white',
                            border: 'none',
                            borderRadius: '50%',
                            width: '24px',
                            height: '24px',
                            cursor: 'pointer',
                            fontSize: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          ×
                        </button>
                        <p style={{
                          margin: 0,
                          padding: '4px',
                          fontSize: '10px',
                          backgroundColor: 'rgba(0,0,0,0.7)',
                          color: 'white',
                          textAlign: 'center',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}>
                          {photo.name}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                
                {errors.venuePhotos && (
                  <p style={{ color: '#ef4444', fontSize: '14px', margin: '4px 0 0 0' }}>
                    {errors.venuePhotos}
                  </p>
                )}
              </div>

              {/* Additional Notes */}
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600', color: '#374151' }}>
                  Additional Notes (Optional)
                </label>
                <textarea
                  value={formData.additionalNotes}
                  onChange={(e) => handleInputChange('additionalNotes', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px',
                    border: '2px solid #e5e7eb',
                    borderRadius: '8px',
                    fontSize: '16px',
                    outline: 'none',
                    minHeight: '100px',
                    resize: 'vertical',
                    boxSizing: 'border-box'
                  }}
                  placeholder="Any additional information you'd like to share about your venue..."
                />
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div style={{
            marginTop: '40px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: '24px',
            borderTop: '1px solid #e5e7eb'
          }}>
            <button
              type="button"
              onClick={prevStep}
              disabled={currentStep === 1}
              style={{
                padding: '12px 24px',
                backgroundColor: currentStep === 1 ? '#f3f4f6' : '#6b7280',
                color: currentStep === 1 ? '#9ca3af' : 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: currentStep === 1 ? 'not-allowed' : 'pointer',
                fontWeight: '600',
                fontSize: '14px'
              }}
            >
              Previous
            </button>

            <div style={{ display: 'flex', gap: '8px' }}>
              {[1, 2, 3].map(step => (
                <div
                  key={step}
                  style={{
                    width: '32px',
                    height: '4px',
                    backgroundColor: currentStep >= step ? '#10b981' : '#e5e7eb',
                    borderRadius: '2px'
                  }}
                />
              ))}
            </div>

            {currentStep < 3 ? (
              <button
                type="button"
                onClick={nextStep}
                style={{
                  padding: '12px 24px',
                  backgroundColor: '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  fontSize: '14px'
                }}
              >
                Next Step
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                style={{
                  padding: '12px 24px',
                  backgroundColor: isSubmitting ? '#9ca3af' : '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                  fontWeight: '600',
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                {isSubmitting ? (
                  <>
                    <div style={{
                      width: '16px',
                      height: '16px',
                      border: '2px solid transparent',
                      borderTop: '2px solid white',
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite'
                    }} />
                    Submitting...
                  </>
                ) : (
                  'Submit Application'
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Spinner CSS */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default VenueOwnerApplication;