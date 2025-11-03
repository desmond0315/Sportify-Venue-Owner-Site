import React, { useState, useEffect } from 'react';
import { doc, getDoc, collection, query, where, getDocs, updateDoc, addDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import OperatingHoursEditor from './OperatingHoursEditor';
import VenueDescriptionEditor from './VenueDescriptionEditor';
import PhotoManagementSystem from './PhotoManagementSystem';
import VenueBookingsManager from './VenueBookingsManager';
import VenueRevenueTracker from './VenueRevenueTracker';
import VenueOwnerChatSystem from './VenueOwnerChatSystem';
import { TournamentManagement } from './TournamentManagement';

const VenueOwnerDashboard = ({ user, onLogout }) => {
  const [venueData, setVenueData] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState('overview');
  const [stats, setStats] = useState({
    totalBookings: 0,
    todaysBookings: 0,
    monthlyRevenue: 0,
    rating: 0
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [showHoursEditor, setShowHoursEditor] = useState(false);
  const [showDescriptionEditor, setShowDescriptionEditor] = useState(false);
  const [showPhotoManager, setShowPhotoManager] = useState(false);
  const [showCourtManager, setShowCourtManager] = useState(false);
const [editingCourt, setEditingCourt] = useState(null);
const [courtFormData, setCourtFormData] = useState({
  courtName: '',
  courtType: 'Indoor',
  pricePerHour: ''
});
  

  useEffect(() => {
    const loadVenueData = async () => {
      if (!user?.venueId) {
        setIsLoading(false);
        return;
      }

      try {
        // Load venue data
        const venueDoc = await getDoc(doc(db, 'venues', user.venueId));
        if (venueDoc.exists()) {
          const venue = { id: venueDoc.id, ...venueDoc.data() };
          setVenueData(venue);
          
          // Update stats with real venue data
          setStats({
            totalBookings: venue.totalReviews || 0,
            todaysBookings: 0, // Will be calculated from real bookings later
            monthlyRevenue: venue.pricePerHour * 10 || 0, // Estimated based on price
            rating: venue.rating || 0
          });
        }

        // For now, use mock data for bookings until booking system is implemented
        setBookings([
          {
            id: 'mock1',
            customerName: 'Demo Customer',
            sport: venueData?.sports?.[0] || 'Sport',
            date: new Date().toISOString().split('T')[0],
            time: '14:00-16:00',
            court: 'Court 1',
            status: 'confirmed',
            amount: venueData?.pricePerHour || 50
          }
        ]);

        setIsLoading(false);
      } catch (error) {
        console.error('Error loading venue data:', error);
        setIsLoading(false);
      }
    };

    loadVenueData();
  }, [user]);

  useEffect(() => {
  const loadVenueData = async () => {
    if (!user?.venueId) {
      setIsLoading(false);
      return;
    }

    try {
      // Load venue data
      const venueDoc = await getDoc(doc(db, 'venues', user.venueId));
      if (venueDoc.exists()) {
        const venue = { id: venueDoc.id, ...venueDoc.data() };
        setVenueData(venue);
        
        // Update stats with real venue data
        setStats({
          totalBookings: venue.totalReviews || 0,
          todaysBookings: 0,
          monthlyRevenue: venue.pricePerHour * 10 || 0,
          rating: venue.rating || 0
        });
      }

      // Load real bookings from Firebase - ADD THIS SECTION
      const bookingsRef = collection(db, 'bookings');
      const q = query(
        bookingsRef,
        where('venueId', '==', user.venueId)
      );
      
      const bookingsSnapshot = await getDocs(q);
      const bookingsData = bookingsSnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      setBookings(bookingsData);

      setIsLoading(false);
    } catch (error) {
      console.error('Error loading venue data:', error);
      setIsLoading(false);
    }
  };

  loadVenueData();
}, [user]);

  const handleLogout = () => {
    localStorage.removeItem('venueOwnerSession');
    if (onLogout) onLogout();
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatOperatingHours = (operatingHours) => {
    if (!operatingHours) return 'Not set';
    
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    
    return days.map((day, index) => {
      const hours = operatingHours[day];
      if (!hours || hours.closed) {
        return `${dayNames[index]}: Closed`;
      }
      return `${dayNames[index]}: ${hours.open || '09:00'} - ${hours.close || '18:00'}`;
    }).join(', ');
  };

  const getStatusColor = (status) => {
  const colors = {
    pending: '#f59e0b',
    confirmed: '#10b981',
    cancelled: '#ef4444',
    completed: '#6b7280'
  };
  return colors[status] || '#9ca3af';
};

const getStatusBgColor = (status) => {
  const colors = {
    pending: '#fef3c7',
    confirmed: '#d1fae5',
    cancelled: '#fee2e2',
    completed: '#f3f4f6'
  };
  return colors[status] || '#f9fafb';
};

  // Function to toggle venue active status
  const toggleVenueStatus = async () => {
    if (!venueData) return;
    
    setIsUpdating(true);
    try {
      const newStatus = !venueData.isActive;
      await updateDoc(doc(db, 'venues', venueData.id), {
        isActive: newStatus,
        updatedAt: new Date()
      });
      
      setVenueData(prev => ({
        ...prev,
        isActive: newStatus
      }));
      
      alert(`Venue ${newStatus ? 'activated' : 'deactivated'} successfully!`);
    } catch (error) {
      console.error('Error updating venue status:', error);
      alert('Failed to update venue status. Please try again.');
    } finally {
      setIsUpdating(false);
    }
  };

  // Function to update pricing
  const updatePricing = async () => {
    if (!venueData) return;
    
    const newPrice = prompt('Enter new price per hour (RM):', venueData.pricePerHour);
    if (newPrice && !isNaN(newPrice) && parseFloat(newPrice) > 0) {
      setIsUpdating(true);
      try {
        await updateDoc(doc(db, 'venues', venueData.id), {
          pricePerHour: parseFloat(newPrice),
          updatedAt: new Date()
        });
        
        setVenueData(prev => ({
          ...prev,
          pricePerHour: parseFloat(newPrice)
        }));
        
        alert('Pricing updated successfully!');
      } catch (error) {
        console.error('Error updating pricing:', error);
        alert('Failed to update pricing. Please try again.');
      } finally {
        setIsUpdating(false);
      }
    }
  };

  // Function to update total courts
  const updateTotalCourts = async () => {
    if (!venueData) return;
    
    const newCourts = prompt('Enter total number of courts:', venueData.totalCourts);
    if (newCourts && !isNaN(newCourts) && parseInt(newCourts) > 0) {
      setIsUpdating(true);
      try {
        await updateDoc(doc(db, 'venues', venueData.id), {
          totalCourts: parseInt(newCourts),
          updatedAt: new Date()
        });
        
        setVenueData(prev => ({
          ...prev,
          totalCourts: parseInt(newCourts)
        }));
        
        alert('Total courts updated successfully!');
      } catch (error) {
        console.error('Error updating courts:', error);
        alert('Failed to update courts. Please try again.');
      } finally {
        setIsUpdating(false);
      }
    }
  };

  // Function to update sports offered
  const updateSportsOffered = async () => {
    if (!venueData) return;
    
    const currentSports = venueData.sports ? venueData.sports.join(', ') : '';
    const newSports = prompt('Enter sports offered (separated by commas):\nExample: Badminton, Basketball, Tennis', currentSports);
    
    if (newSports !== null) {
      const sportsArray = newSports.split(',').map(sport => sport.trim()).filter(sport => sport.length > 0);
      
      if (sportsArray.length > 0) {
        setIsUpdating(true);
        try {
          await updateDoc(doc(db, 'venues', venueData.id), {
            sports: sportsArray,
            updatedAt: new Date()
          });
          
          setVenueData(prev => ({
            ...prev,
            sports: sportsArray
          }));
          
          alert('Sports offered updated successfully!');
        } catch (error) {
          console.error('Error updating sports:', error);
          alert('Failed to update sports. Please try again.');
        } finally {
          setIsUpdating(false);
        }
      } else {
        alert('Please enter at least one sport.');
      }
    }
  };

  // Function to update amenities
  const updateAmenities = async () => {
    if (!venueData) return;
    
    const currentAmenities = venueData.amenities ? venueData.amenities.join(', ') : '';
    const newAmenities = prompt('Enter amenities (separated by commas):\nExample: Parking, WiFi, Changing Rooms, Air Conditioning', currentAmenities);
    
    if (newAmenities !== null) {
      const amenitiesArray = newAmenities.split(',').map(amenity => amenity.trim()).filter(amenity => amenity.length > 0);
      
      setIsUpdating(true);
      try {
        await updateDoc(doc(db, 'venues', venueData.id), {
          amenities: amenitiesArray,
          updatedAt: new Date()
        });
        
        setVenueData(prev => ({
          ...prev,
          amenities: amenitiesArray
        }));
        
        alert('Amenities updated successfully!');
      } catch (error) {
        console.error('Error updating amenities:', error);
        alert('Failed to update amenities. Please try again.');
      } finally {
        setIsUpdating(false);
      }
    }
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
          <div>Loading dashboard...</div>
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

  // Court management functions
const handleAddCourt = async () => {
  if (!courtFormData.courtName.trim()) {
    alert('Please enter a court name');
    return;
  }
  if (!courtFormData.pricePerHour || courtFormData.pricePerHour < 1) {
    alert('Please enter a valid price per hour');
    return;
  }

  setIsUpdating(true);
  try {
    const newCourtId = Date.now().toString();
    const courtNumber = (venueData.courts || []).length + 1;
    
    const newCourt = {
      id: newCourtId,
      courtName: courtFormData.courtName.trim(),
      courtType: courtFormData.courtType,
      pricePerHour: parseInt(courtFormData.pricePerHour)
    };

    const updatedCourts = [...(venueData.courts || []), newCourt];
    
    // Calculate MINIMUM price instead of average
    const minPrice = Math.min(...updatedCourts.map(court => court.pricePerHour));

    await updateDoc(doc(db, 'venues', venueData.id), {
      courts: updatedCourts,
      totalCourts: updatedCourts.length,
      pricePerHour: minPrice,  // Changed from averagePrice to minPrice
      updatedAt: new Date()
    });

    // Add to courts subcollection
    const courtsCollectionRef = collection(db, 'venues', venueData.id, 'courts');
    await addDoc(courtsCollectionRef, {
      courtName: newCourt.courtName,
      courtType: newCourt.courtType,
      courtNumber: courtNumber,
      type: newCourt.courtType,
      pricePerHour: newCourt.pricePerHour,
      isActive: true,
      isAvailable: true,
      createdAt: new Date()
    });

    setVenueData(prev => ({
      ...prev,
      courts: updatedCourts,
      totalCourts: updatedCourts.length,
      pricePerHour: minPrice  // Changed here too
    }));

    setCourtFormData({
      courtName: '',
      courtType: 'Indoor',
      pricePerHour: ''
    });
    setShowCourtManager(false);

    alert('Court added successfully!');
  } catch (error) {
    console.error('Error adding court:', error);
    alert('Failed to add court. Please try again.');
  } finally {
    setIsUpdating(false);
  }
};

const handleUpdateCourt = async () => {
  if (!editingCourt) return;
  if (!courtFormData.courtName.trim()) {
    alert('Please enter a court name');
    return;
  }
  if (!courtFormData.pricePerHour || courtFormData.pricePerHour < 1) {
    alert('Please enter a valid price per hour');
    return;
  }

  setIsUpdating(true);
  try {
    const updatedCourts = venueData.courts.map(court => 
      court.id === editingCourt.id 
        ? {
            ...court,
            courtName: courtFormData.courtName.trim(),
            courtType: courtFormData.courtType,
            pricePerHour: parseInt(courtFormData.pricePerHour)
          }
        : court
    );

    // Calculate MINIMUM price
    const minPrice = Math.min(...updatedCourts.map(court => court.pricePerHour));

    // Update main venue document
    await updateDoc(doc(db, 'venues', venueData.id), {
      courts: updatedCourts,
      pricePerHour: minPrice,
      updatedAt: new Date()
    });

    // IMPORTANT: Also update the subcollection
    // Find the court in the subcollection by matching courtName
    const courtsCollectionRef = collection(db, 'venues', venueData.id, 'courts');
    const courtsQuery = query(
      courtsCollectionRef, 
      where('courtName', '==', editingCourt.courtName)
    );
    const courtsSnapshot = await getDocs(courtsQuery);
    
    // Update the matching court document in subcollection
    if (!courtsSnapshot.empty) {
      const courtDocRef = courtsSnapshot.docs[0].ref;
      await updateDoc(courtDocRef, {
        courtName: courtFormData.courtName.trim(),
        courtType: courtFormData.courtType,
        type: courtFormData.courtType, // Flutter uses 'type' field
        pricePerHour: parseInt(courtFormData.pricePerHour),
        updatedAt: new Date()
      });
    }

    setVenueData(prev => ({
      ...prev,
      courts: updatedCourts,
      pricePerHour: minPrice
    }));

    setEditingCourt(null);
    setCourtFormData({
      courtName: '',
      courtType: 'Indoor',
      pricePerHour: ''
    });
    setShowCourtManager(false);

    alert('Court updated successfully!');
  } catch (error) {
    console.error('Error updating court:', error);
    alert('Failed to update court. Please try again.');
  } finally {
    setIsUpdating(false);
  }
};

const handleDeleteCourt = async (courtId) => {
  if (!window.confirm('Are you sure you want to delete this court? This action cannot be undone.')) {
    return;
  }

  setIsUpdating(true);
  try {
    const courtToDelete = venueData.courts.find(court => court.id === courtId);
    if (!courtToDelete) {
      setIsUpdating(false);
      return;
    }

    const updatedCourts = venueData.courts.filter(court => court.id !== courtId);
    
    if (updatedCourts.length === 0) {
      alert('You must have at least one court. Cannot delete the last court.');
      setIsUpdating(false);
      return;
    }

    // Calculate MINIMUM price
    const minPrice = Math.min(...updatedCourts.map(court => court.pricePerHour));

    // Update main venue document
    await updateDoc(doc(db, 'venues', venueData.id), {
      courts: updatedCourts,
      totalCourts: updatedCourts.length,
      pricePerHour: minPrice,
      updatedAt: new Date()
    });

    // IMPORTANT: Also delete from subcollection
    const courtsCollectionRef = collection(db, 'venues', venueData.id, 'courts');
    const courtsQuery = query(
      courtsCollectionRef,
      where('courtName', '==', courtToDelete.courtName)
    );
    const courtsSnapshot = await getDocs(courtsQuery);
    
    if (!courtsSnapshot.empty) {
      const courtDocRef = courtsSnapshot.docs[0].ref;
      await deleteDoc(courtDocRef);
    }

    setVenueData(prev => ({
      ...prev,
      courts: updatedCourts,
      totalCourts: updatedCourts.length,
      pricePerHour: minPrice
    }));

    alert('Court deleted successfully!');
  } catch (error) {
    console.error('Error deleting court:', error);
    alert('Failed to delete court. Please try again.');
  } finally {
    setIsUpdating(false);
  }
};

const startEditingCourt = (court) => {
  setEditingCourt(court);
  setCourtFormData({
    courtName: court.courtName,
    courtType: court.courtType,
    pricePerHour: court.pricePerHour.toString()
  });
  setShowCourtManager(true);
};

const cancelCourtEdit = () => {
  setEditingCourt(null);
  setCourtFormData({
    courtName: '',
    courtType: 'Indoor',
    pricePerHour: ''
  });
};
  

  const renderOverview = () => {
  // Get recent bookings (last 5)

  const recentBookings = bookings
    .sort((a, b) => {
      // Sort by date (newest first)
      const dateCompare = new Date(b.date) - new Date(a.date);
      if (dateCompare !== 0) return dateCompare;
      
      // If same date, sort by time
      const aTime = a.startTime || a.timeSlot?.split('-')[0] || '00:00';
      const bTime = b.startTime || b.timeSlot?.split('-')[0] || '00:00';
      return bTime.localeCompare(aTime);
    })
    .slice(0, 5);

  return (
    <div>
      {/* Welcome Section with Real Data */}
      <div style={{
        background: venueData?.isActive 
          ? 'linear-gradient(135deg, #10b981, #059669)' 
          : 'linear-gradient(135deg, #ef4444, #dc2626)',
        borderRadius: '16px',
        padding: '32px',
        color: 'white',
        marginBottom: '32px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 'bold', margin: '0 0 8px 0' }}>
              Welcome back, {user?.ownerName}!
            </h1>
            <p style={{ fontSize: '16px', opacity: 0.9, margin: '0 0 8px 0' }}>
              {venueData?.name || 'Your Venue'} Dashboard
            </p>
            <div style={{
              display: 'inline-block',
              padding: '4px 12px',
              borderRadius: '16px',
              backgroundColor: 'rgba(255, 255, 255, 0.2)',
              fontSize: '12px',
              fontWeight: '500'
            }}>
              Status: {venueData?.isActive ? 'Active' : 'Inactive'}
            </div>
          </div>
          <button
            onClick={toggleVenueStatus}
            disabled={isUpdating}
            style={{
              padding: '12px 24px',
              backgroundColor: 'rgba(255, 255, 255, 0.2)',
              color: 'white',
              border: '2px solid white',
              borderRadius: '8px',
              cursor: isUpdating ? 'not-allowed' : 'pointer',
              fontWeight: '600',
              fontSize: '14px'
            }}
          >
            {isUpdating ? 'Updating...' : (venueData?.isActive ? 'Deactivate Venue' : 'Activate Venue')}
          </button>
        </div>
      </div>

      {/* Stats Cards with Real Data */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '24px',
        marginBottom: '32px'
      }}>
        <div style={{
          backgroundColor: 'white',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', color: '#6b7280' }}>Total Courts</h3>
            <div style={{
              width: '40px',
              height: '40px',
              backgroundColor: '#fef3e2',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <span style={{ fontSize: '20px' }}>🏟</span>
            </div>
          </div>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: '#1f2937', margin: '0 0 8px 0' }}>
            {venueData?.totalCourts || 0}
          </p>
          <p style={{ fontSize: '14px', color: '#10b981', margin: 0, fontWeight: '500' }}>
            Available courts
          </p>
        </div>

        <div style={{
          backgroundColor: 'white',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', color: '#6b7280' }}>Price per Hour</h3>
            <div style={{
              width: '40px',
              height: '40px',
              backgroundColor: '#e0f2fe',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <span style={{ fontSize: '20px' }}>💰</span>
            </div>
          </div>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: '#1f2937', margin: '0 0 8px 0' }}>
            RM {venueData?.pricePerHour || 0}
          </p>
          <p style={{ fontSize: '14px', color: '#3b82f6', margin: 0, fontWeight: '500' }}>
            Current rate
          </p>
        </div>

        <div style={{
          backgroundColor: 'white',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', color: '#6b7280' }}>Total Reviews</h3>
            <div style={{
              width: '40px',
              height: '40px',
              backgroundColor: '#f3e8ff',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <span style={{ fontSize: '20px' }}>📝</span>
            </div>
          </div>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: '#1f2937', margin: '0 0 8px 0' }}>
            {venueData?.totalReviews || 0}
          </p>
          <p style={{ fontSize: '14px', color: '#8b5cf6', margin: 0, fontWeight: '500' }}>
            Customer reviews
          </p>
        </div>

        <div style={{
          backgroundColor: 'white',
          padding: '24px',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', color: '#6b7280' }}>Average Rating</h3>
            <div style={{
              width: '40px',
              height: '40px',
              backgroundColor: '#fef3e2',
              borderRadius: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <span style={{ fontSize: '20px' }}>⭐</span>
            </div>
          </div>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: '#1f2937', margin: '0 0 8px 0' }}>
            {venueData?.rating || 0}
          </p>
          <p style={{ fontSize: '14px', color: '#f59e0b', margin: 0, fontWeight: '500' }}>
            Out of 5 stars
          </p>
        </div>
      </div>

      {/* Venue Quick Info */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
        border: '1px solid #e5e7eb',
        marginBottom: '32px',
        overflow: 'hidden'
      }}>
        <div style={{ padding: '24px', borderBottom: '1px solid #e5e7eb' }}>
          <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#1f2937', margin: 0 }}>
            Venue Information
          </h2>
        </div>
        <div style={{ padding: '24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
            <div>
              <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#374151', margin: '0 0 8px 0' }}>
                Sports Offered
              </h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {venueData?.sports?.map((sport, index) => (
                  <span
                    key={index}
                    style={{
                      padding: '4px 12px',
                      backgroundColor: '#e0f2fe',
                      color: '#0891b2',
                      borderRadius: '16px',
                      fontSize: '12px',
                      fontWeight: '500'
                    }}
                  >
                    {sport}
                  </span>
                )) || <span style={{ color: '#9ca3af' }}>No sports listed</span>}
              </div>
            </div>
            
            <div>
              <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#374151', margin: '0 0 8px 0' }}>
                Location
              </h4>
              <p style={{ margin: 0, fontSize: '14px', color: '#6b7280' }}>
                {venueData?.location || 'Location not available'}
              </p>
            </div>
            
            <div>
              <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#374151', margin: '0 0 8px 0' }}>
                Operating Hours
              </h4>
              <p style={{ margin: 0, fontSize: '14px', color: '#6b7280' }}>
                {formatOperatingHours(venueData?.operatingHours)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Bookings - UPDATED SECTION */}
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
        border: '1px solid #e5e7eb',
        overflow: 'hidden'
      }}>
        <div style={{ 
          padding: '24px', 
          borderBottom: '1px solid #e5e7eb',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#1f2937', margin: '0 0 4px 0' }}>
              Recent Bookings
            </h2>
            <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
              Latest bookings from your customers
            </p>
          </div>
          <button
            onClick={() => setCurrentPage('bookings')}
            style={{
              padding: '8px 16px',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            View All Bookings →
          </button>
        </div>

        {recentBookings.length === 0 ? (
          <div style={{ padding: '60px 20px', textAlign: 'center' }}>
            <div style={{ fontSize: '64px', marginBottom: '16px' }}>📅</div>
            <h3 style={{ color: '#6b7280', margin: '0 0 8px 0' }}>No Bookings Yet</h3>
            <p style={{ color: '#9ca3af', margin: 0 }}>
              Bookings from customers will appear here
            </p>
          </div>
        ) : (
          <div style={{ padding: '16px' }}>
            {recentBookings.map((booking) => {
  // Calculate time range
  const startTime = booking.timeSlot || booking.startTime || 'N/A';
  const endTime = booking.endTime || '';
  let timeDisplay = startTime;
  
  if (endTime) {
    timeDisplay = `${startTime}-${endTime}`;
  } else if (startTime !== 'N/A' && booking.duration) {
    // Calculate end time from start time + duration
    const [hours, minutes = '00'] = startTime.split(':');
    const startHour = parseInt(hours);
    const endHour = startHour + parseInt(booking.duration);
    timeDisplay = `${startTime}-${endHour.toString().padStart(2, '0')}:${minutes}`;
  }

  return (
    <div
      key={booking.id}
      style={{
        padding: '16px',
        marginBottom: '12px',
        backgroundColor: '#f9fafb',
        borderRadius: '8px',
        border: '1px solid #e5e7eb',
        transition: 'all 0.2s ease',
        cursor: 'pointer'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = '#f3f4f6';
        e.currentTarget.style.borderColor = '#d1d5db';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = '#f9fafb';
        e.currentTarget.style.borderColor = '#e5e7eb';
      }}
      onClick={() => setCurrentPage('bookings')}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            <h4 style={{ 
              margin: 0, 
              fontSize: '16px', 
              fontWeight: '600', 
              color: '#1f2937' 
            }}>
              {booking.userName || booking.userEmail || booking.userPhone || 'Customer'}
            </h4>
            <span style={{
              padding: '4px 12px',
              backgroundColor: getStatusBgColor(booking.status),
              color: getStatusColor(booking.status),
              borderRadius: '12px',
              fontSize: '12px',
              fontWeight: '600',
              textTransform: 'capitalize'
            }}>
              {booking.status}
            </span>
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '12px',
            marginTop: '12px'
          }}>
            <div>
              <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '500' }}>
                📅 Date:
              </span>
              <p style={{ margin: '2px 0 0 0', fontSize: '14px', color: '#1f2937', fontWeight: '500' }}>
                {formatDate(booking.date)}
              </p>
            </div>

            <div>
              <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '500' }}>
                ⏰ Time:
              </span>
              <p style={{ margin: '2px 0 0 0', fontSize: '14px', color: '#1f2937', fontWeight: '500' }}>
                {timeDisplay}
              </p>
            </div>

            <div>
              <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '500' }}>
                🏟 Court:
              </span>
              <p style={{ margin: '2px 0 0 0', fontSize: '14px', color: '#1f2937', fontWeight: '500' }}>
                {booking.courtName || booking.courtId || `Court ${booking.courtNumber}` || 'N/A'}
              </p>
            </div>

            <div>
              <span style={{ fontSize: '12px', color: '#6b7280', fontWeight: '500' }}>
                💰 Amount:
              </span>
              <p style={{ margin: '2px 0 0 0', fontSize: '14px', color: '#10b981', fontWeight: '700' }}>
                RM {booking.totalPrice || booking.paidAmount || (booking.pricePerHour * booking.duration) || 0}
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            setCurrentPage('bookings');
          }}
          style={{
            padding: '6px 12px',
            backgroundColor: '#3b82f6',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '12px',
            fontWeight: '500',
            whiteSpace: 'nowrap'
          }}
        >
          View Details
        </button>
      </div>
    </div>
  );
})}
          </div>
        )}
      </div>
    </div>
  );
};

  const renderVenueSettings = () => (
  <div>
    <h2 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1f2937', marginBottom: '24px' }}>
      Venue Settings
    </h2>
    
    {venueData && (
      <div>
        {/* SECTION 1: VENUE STATUS (Full Width)*/}
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb',
          padding: '24px',
          marginBottom: '24px'
        }}>
          <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: '0 0 16px 0' }}>
            Venue Status
          </h3>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px',
            backgroundColor: venueData.isActive ? '#f0f9f4' : '#fef2f2',
            borderRadius: '8px',
            border: `1px solid ${venueData.isActive ? '#d1fae5' : '#fecaca'}`
          }}>
            <div>
              <p style={{ margin: '0 0 4px 0', fontSize: '16px', fontWeight: '600', color: '#1f2937' }}>
                {venueData.isActive ? 'Venue is Active' : 'Venue is Inactive'}
              </p>
              <p style={{ margin: 0, fontSize: '14px', color: '#6b7280' }}>
                {venueData.isActive 
                  ? 'Your venue is visible to customers and accepting bookings'
                  : 'Your venue is hidden from customers and not accepting bookings'
                }
              </p>
            </div>
            <button
              onClick={toggleVenueStatus}
              disabled={isUpdating}
              style={{
                padding: '8px 16px',
                backgroundColor: venueData.isActive ? '#ef4444' : '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: isUpdating ? 'not-allowed' : 'pointer',
                fontWeight: '500',
                fontSize: '14px',
                whiteSpace: 'nowrap'
              }}
            >
              {isUpdating ? 'Updating...' : (venueData.isActive ? 'Deactivate' : 'Activate')}
            </button>
          </div>
        </div>

        {/*  SECTION 2: TWO COLUMN LAYOUT  */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '24px',
          marginBottom: '24px'
        }}>
          
          {/* LEFT COLUMN: Venue Information */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
            border: '1px solid #e5e7eb',
            padding: '24px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: '0 0 20px 0' }}>
              Venue Information
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Venue Name */}
              <div>
                <label style={{ fontSize: '12px', color: '#6b7280', fontWeight: '500', display: 'block', marginBottom: '6px' }}>
                  Venue Name
                </label>
                <p style={{ margin: 0, fontSize: '16px', color: '#1f2937', fontWeight: '600' }}>
                  {venueData.name}
                </p>
                <p style={{ fontSize: '11px', color: '#9ca3af', margin: '4px 0 0 0' }}>
                  Contact admin to change venue name
                </p>
              </div>

              {/* Location */}
              <div>
                <label style={{ fontSize: '12px', color: '#6b7280', fontWeight: '500', display: 'block', marginBottom: '6px' }}>
                  Location
                </label>
                <p style={{ margin: 0, fontSize: '14px', color: '#1f2937' }}>
                  {venueData.location}
                </p>
                <p style={{ fontSize: '11px', color: '#9ca3af', margin: '4px 0 0 0' }}>
                  Contact admin to change location
                </p>
              </div>

              {/* Total Courts */}
              <div>
                <label style={{ fontSize: '12px', color: '#6b7280', fontWeight: '500', display: 'block', marginBottom: '6px' }}>
                  Total Courts
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <p style={{ margin: 0, fontSize: '20px', color: '#1f2937', fontWeight: '700' }}>
                    {venueData.totalCourts}
                  </p>
                  <span style={{
                    padding: '4px 12px',
                    backgroundColor: '#f0f9f4',
                    color: '#059669',
                    borderRadius: '12px',
                    fontSize: '12px',
                    fontWeight: '600'
                  }}>
                    {venueData.totalCourts} {venueData.totalCourts === 1 ? 'Court' : 'Courts'} Available
                  </span>
                </div>
              </div>

              {/* Minimum Price */}
              <div>
                <label style={{ fontSize: '12px', color: '#6b7280', fontWeight: '500', display: 'block', marginBottom: '6px' }}>
                  Starting Price (Minimum)
                </label>
                <p style={{ margin: 0, fontSize: '20px', color: '#10b981', fontWeight: '700' }}>
                  RM {venueData.pricePerHour}
                  <span style={{ fontSize: '14px', color: '#6b7280', fontWeight: '400' }}>/hour</span>
                </p>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Quick Actions */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
            border: '1px solid #e5e7eb',
            padding: '24px'
          }}>
            <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: '0 0 20px 0' }}>
              Quick Actions
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <button
                onClick={() => setShowHoursEditor(true)}
                style={{
                  padding: '14px 20px',
                  backgroundColor: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  fontSize: '14px',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <span> Manage Operating Hours</span>
                <span style={{ fontSize: '18px' }}>→</span>
              </button>
              
              <button
                onClick={() => setShowDescriptionEditor(true)}
                style={{
                  padding: '14px 20px',
                  backgroundColor: '#6366f1',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  fontSize: '14px',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <span> Edit Description</span>
                <span style={{ fontSize: '18px' }}>→</span>
              </button>
              
              <button
                onClick={() => setShowPhotoManager(true)}
                style={{
                  padding: '14px 20px',
                  backgroundColor: '#f59e0b',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontWeight: '600',
                  fontSize: '14px',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <span> Manage Photos</span>
                <span style={{ fontSize: '18px' }}>→</span>
              </button>
            </div>
          </div>
        </div>

        {/*  SECTION 3: COURT MANAGEMENT (Full Width)  */}
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          border: '1px solid #e5e7eb',
          padding: '24px',
          marginBottom: '24px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
            <div>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: '0 0 4px 0' }}>
                Court Management
              </h3>
              <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
                Manage your venue's courts, pricing, and availability
              </p>
            </div>
            <button
              onClick={() => {
                cancelCourtEdit();
                setShowCourtManager(true);
              }}
              style={{
                padding: '10px 20px',
                backgroundColor: '#10b981',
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
              <span style={{ fontSize: '18px' }}>+</span> Add New Court
            </button>
          </div>

          {/* Courts List */}
          {venueData.courts && venueData.courts.length > 0 ? (
            <div>
              <div style={{ display: 'grid', gap: '12px', marginBottom: '20px' }}>
                {venueData.courts.map((court) => (
                  <div key={court.id} style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px 20px',
                    backgroundColor: '#f9fafb',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = '#f3f4f6';
                    e.currentTarget.style.borderColor = '#d1d5db';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#f9fafb';
                    e.currentTarget.style.borderColor = '#e5e7eb';
                  }}>
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div style={{
                        width: '48px',
                        height: '48px',
                        backgroundColor: court.courtType === 'Indoor' ? '#dbeafe' : '#fef3c7',
                        borderRadius: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '20px'
                      }}>
                        {court.courtType === 'Indoor' ? '🏠' : '☀️'}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '6px' }}>
                          <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '600', color: '#1f2937' }}>
                            {court.courtName}
                          </h4>
                          <span style={{
                            padding: '4px 12px',
                            backgroundColor: court.courtType === 'Indoor' ? '#dbeafe' : court.courtType === 'Outdoor' ? '#fef3c7' : '#f3e8ff',
                            color: court.courtType === 'Indoor' ? '#1e40af' : court.courtType === 'Outdoor' ? '#92400e' : '#6b21a8',
                            borderRadius: '12px',
                            fontSize: '12px',
                            fontWeight: '600'
                          }}>
                            {court.courtType}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: '16px', color: '#10b981', fontWeight: '700' }}>
                          RM {court.pricePerHour}
                          <span style={{ fontSize: '13px', color: '#6b7280', fontWeight: '400' }}>/hour</span>
                        </p>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={() => startEditingCourt(court)}
                        style={{
                          padding: '8px 16px',
                          backgroundColor: '#3b82f6',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: '500'
                        }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteCourt(court.id)}
                        disabled={venueData.courts.length === 1}
                        style={{
                          padding: '8px 16px',
                          backgroundColor: venueData.courts.length === 1 ? '#e5e7eb' : '#ef4444',
                          color: venueData.courts.length === 1 ? '#9ca3af' : 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: venueData.courts.length === 1 ? 'not-allowed' : 'pointer',
                          fontSize: '13px',
                          fontWeight: '500'
                        }}
                        title={venueData.courts.length === 1 ? 'Cannot delete the last court' : 'Delete court'}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pricing Summary */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 1fr',
                gap: '16px',
                padding: '20px',
                backgroundColor: '#f0f9f4',
                borderRadius: '8px',
                border: '1px solid #d1fae5'
              }}>
                <div style={{ textAlign: 'center' }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#047857', fontWeight: '600', textTransform: 'uppercase' }}>
                    Total Courts
                  </p>
                  <p style={{ margin: 0, fontSize: '28px', color: '#065f46', fontWeight: '700' }}>
                    {venueData.totalCourts}
                  </p>
                </div>
                <div style={{ textAlign: 'center', borderLeft: '2px solid #d1fae5', borderRight: '2px solid #d1fae5' }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#047857', fontWeight: '600', textTransform: 'uppercase' }}>
                    Starting From
                  </p>
                  <p style={{ margin: 0, fontSize: '28px', color: '#065f46', fontWeight: '700' }}>
                    RM {venueData.pricePerHour}
                  </p>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#047857', fontWeight: '600', textTransform: 'uppercase' }}>
                    Highest Rate
                  </p>
                  <p style={{ margin: 0, fontSize: '28px', color: '#065f46', fontWeight: '700' }}>
                    RM {Math.max(...venueData.courts.map(c => c.pricePerHour))}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div style={{
              padding: '32px',
              textAlign: 'center',
              backgroundColor: '#fef2f2',
              border: '2px dashed #fecaca',
              borderRadius: '8px'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '12px' }}>🏟️</div>
              <p style={{ color: '#ef4444', margin: 0, fontSize: '14px', fontWeight: '500' }}>
                No courts configured. Please add at least one court.
              </p>
            </div>
          )}
        </div>

        {/*  SECTION 4: TWO COLUMN LAYOUT (Sports & Amenities) */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '24px',
          marginBottom: '24px'
        }}>
          
          {/* LEFT: Sports Offered */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
            border: '1px solid #e5e7eb',
            padding: '24px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                Sports Offered
              </h3>
              <button
                onClick={updateSportsOffered}
                disabled={isUpdating}
                style={{
                  padding: '6px 14px',
                  backgroundColor: '#f59e0b',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: isUpdating ? 'not-allowed' : 'pointer',
                  fontSize: '12px',
                  fontWeight: '500'
                }}
              >
                {isUpdating ? 'Updating...' : ' Edit'}
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {venueData.sports?.map((sport, index) => (
                <span
                  key={index}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: '#e0f2fe',
                    color: '#0891b2',
                    borderRadius: '20px',
                    fontSize: '14px',
                    fontWeight: '500'
                  }}
                >
                  {sport}
                </span>
              )) || <span style={{ color: '#9ca3af', fontSize: '14px' }}>No sports configured</span>}
            </div>
          </div>

          {/* RIGHT: Amenities */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '12px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
            border: '1px solid #e5e7eb',
            padding: '24px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '600', color: '#1f2937', margin: 0 }}>
                Amenities
              </h3>
              <button
                onClick={updateAmenities}
                disabled={isUpdating}
                style={{
                  padding: '6px 14px',
                  backgroundColor: '#8b5cf6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: isUpdating ? 'not-allowed' : 'pointer',
                  fontSize: '12px',
                  fontWeight: '500'
                }}
              >
                {isUpdating ? 'Updating...' : ' Edit'}
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {venueData.amenities?.length > 0 ? (
                venueData.amenities.map((amenity, index) => (
                  <span
                    key={index}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: '#f3e8ff',
                      color: '#9333ea',
                      borderRadius: '20px',
                      fontSize: '14px',
                      fontWeight: '500'
                    }}
                  >
                    {amenity}
                  </span>
                ))
              ) : (
                <div style={{
                  padding: '16px',
                  backgroundColor: '#f9fafb',
                  borderRadius: '8px',
                  border: '2px dashed #d1d5db',
                  textAlign: 'center',
                  width: '100%'
                }}>
                  <p style={{ margin: 0, color: '#9ca3af', fontSize: '14px' }}>
                    No amenities added yet
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    )}
  </div>
);


  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#f7fafc',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    }}>
      {/* Header */}
      <header style={{
        backgroundColor: 'white',
        padding: '16px 24px',
        borderBottom: '1px solid #e2e8f0',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <h1 style={{
            fontSize: '24px',
            fontWeight: 'bold', 
            color: '#2d3748',
            margin: 0
          }}>
            Venue Owner Dashboard
          </h1>
          
          {/* Breadcrumb */}
          {currentPage !== 'overview' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#9ca3af' }}>/</span>
              <button
                onClick={() => setCurrentPage('overview')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#3b82f6',
                  cursor: 'pointer',
                  fontSize: '14px',
                  textDecoration: 'underline'
                }}
              >
                Overview
              </button>
              <span style={{ color: '#9ca3af' }}>/</span>
              <span style={{ color: '#6b7280', fontSize: '14px', textTransform: 'capitalize' }}>
                {currentPage}
              </span>
            </div>
          )}
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{ color: '#6b7280', fontSize: '14px' }}>
            Welcome, {user?.ownerName}
          </span>
          <button
            onClick={handleLogout}
            style={{
              padding: '8px 16px',
              backgroundColor: '#ef4444',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.target.style.backgroundColor = '#dc2626';
            }}
            onMouseLeave={(e) => {
              e.target.style.backgroundColor = '#ef4444';
            }}
          >
            Logout
          </button>
        </div>
      </header>

      {/* Sidebar Navigation */}
      <div style={{ display: 'flex' }}>
        <nav style={{
          width: '250px',
          backgroundColor: 'white',
          minHeight: 'calc(100vh - 73px)',
          borderRight: '1px solid #e2e8f0',
          padding: '24px 0'
        }}>
          <div style={{ padding: '0 24px' }}>
            {[
              { key: 'overview', label: 'Overview', icon: '📊' },
              { key: 'bookings', label: 'Bookings', icon: '📅' },
              { key: 'messages', label: 'Messages', icon: '💬' },
              { key: 'settings', label: 'Venue Settings', icon: '⚙️' },
              { key: 'revenue', label: 'Revenue', icon: '💰' },
              { key: 'tournaments', label: 'Tournaments', icon: '🏆' }


            ].map(({ key, label, icon }) => (
              
              
              <button
                key={key}
                onClick={() => setCurrentPage(key)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 16px',
                  marginBottom: '8px',
                  backgroundColor: currentPage === key ? '#f0f9f4' : 'transparent',
                  color: currentPage === key ? '#059669' : '#6b7280',
                  border: currentPage === key ? '1px solid #d1fae5' : '1px solid transparent',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: currentPage === key ? '600' : '500',
                  transition: 'all 0.2s ease',
                  textAlign: 'left'
                }}
                onMouseEnter={(e) => {
                  if (currentPage !== key) {
                    e.target.style.backgroundColor = '#f9fafb';
                  }
                }}
                onMouseLeave={(e) => {
                  if (currentPage !== key) {
                    e.target.style.backgroundColor = 'transparent';
                  }
                }}
              >
                <span style={{ fontSize: '16px' }}>{icon}</span>
                {label}
              </button>
            ))}
          </div>
        </nav>

        {/* Main Content */}
        <main style={{ flex: 1, padding: '24px' }}>
          {currentPage === 'overview' && renderOverview()}
          {currentPage === 'settings' && renderVenueSettings()}
          {currentPage === 'bookings' && (
  <VenueBookingsManager 
    venueId={venueData?.id || user?.venueId}
    venueName={venueData?.name}
  />
)}
{currentPage === 'messages' && (
  <VenueOwnerChatSystem
    venueOwnerId={user?.id || user?.uid || user?.venueOwnerId || user?.ownerId}
    venueOwnerName={user?.ownerName || user?.name || 'Owner'}
    venueId={user?.venueId || venueData?.id}
    venueName={venueData?.name || 'Your Venue'}
  />
)}
          {currentPage === 'revenue' && <VenueRevenueTracker venueId={venueData?.id} />}
          {currentPage === 'tournaments' && (
  <TournamentManagement 
    venueId={venueData?.id || user?.venueId}
    venueName={venueData?.name || 'Your Venue'}
    venueOwnerId={user?.id || user?.uid || user?.venueOwnerId}
  />
          )}
        </main>
      </div>

      {/* Modal Components */}
      {showHoursEditor && (
        <OperatingHoursEditor
          venueData={venueData}
          onUpdate={(updatedVenue) => {
            setVenueData(updatedVenue);
            setShowHoursEditor(false);
          }}
          onCancel={() => setShowHoursEditor(false)}
        />
      )}

      {showDescriptionEditor && (
        <VenueDescriptionEditor
          venueData={venueData}
          onUpdate={(updatedVenue) => {
            setVenueData(updatedVenue);
            setShowDescriptionEditor(false);
          }}
          onCancel={() => setShowDescriptionEditor(false)}
        />
      )}

      {showPhotoManager && (
        <PhotoManagementSystem
          venueData={venueData}
          onUpdate={(updatedVenue) => {
            setVenueData(updatedVenue);
            setShowPhotoManager(false);
          }}
          onCancel={() => setShowPhotoManager(false)}
        />
      )}

      {/* Court Manager Modal - ADD THIS */}
{showCourtManager && (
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
          {editingCourt ? 'Edit Court' : 'Add New Court'}
        </h2>
        <p style={{
          fontSize: '14px',
          color: '#6b7280',
          margin: 0
        }}>
          {editingCourt ? 'Update court information' : 'Add a new court to your venue'}
        </p>
      </div>

      <div style={{ padding: '24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              fontWeight: '600',
              color: '#374151',
              fontSize: '14px'
            }}>
              Court Name *
            </label>
            <input
              type="text"
              value={courtFormData.courtName}
              onChange={(e) => setCourtFormData(prev => ({ ...prev, courtName: e.target.value }))}
              placeholder="e.g., Court A, Main Court, Premium Court 1"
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

          <div>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              fontWeight: '600',
              color: '#374151',
              fontSize: '14px'
            }}>
              Court Type *
            </label>
            <select
              value={courtFormData.courtType}
              onChange={(e) => setCourtFormData(prev => ({ ...prev, courtType: e.target.value }))}
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #e5e7eb',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                boxSizing: 'border-box',
                backgroundColor: 'white'
              }}
            >
              <option value="Indoor">Indoor</option>
              <option value="Outdoor">Outdoor</option>
              <option value="Covered">Covered</option>
              <option value="Semi-Indoor">Semi-Indoor</option>
            </select>
          </div>

          <div>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              fontWeight: '600',
              color: '#374151',
              fontSize: '14px'
            }}>
              Price Per Hour (RM) *
            </label>
            <input
              type="number"
              value={courtFormData.pricePerHour}
              onChange={(e) => setCourtFormData(prev => ({ ...prev, pricePerHour: e.target.value }))}
              placeholder="50"
              min="1"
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
        </div>
      </div>

      <div style={{
        padding: '24px',
        borderTop: '1px solid #e5e7eb',
        display: 'flex',
        justifyContent: 'space-between',
        gap: '12px'
      }}>
        <button
          onClick={() => {
            setShowCourtManager(false);
            cancelCourtEdit();
          }}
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
          onClick={editingCourt ? handleUpdateCourt : handleAddCourt}
          disabled={isUpdating || !courtFormData.courtName.trim() || !courtFormData.pricePerHour}
          style={{
            padding: '12px 24px',
            backgroundColor: isUpdating || !courtFormData.courtName.trim() || !courtFormData.pricePerHour ? '#9ca3af' : '#10b981',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: isUpdating || !courtFormData.courtName.trim() || !courtFormData.pricePerHour ? 'not-allowed' : 'pointer',
            fontWeight: '600',
            fontSize: '14px',
            flex: 2
          }}
        >
          {isUpdating ? (editingCourt ? 'Updating...' : 'Adding...') : (editingCourt ? 'Update Court' : 'Add Court')}
        </button>
      </div>
    </div>
  </div>
)}
    </div>
  );
};

export default VenueOwnerDashboard;