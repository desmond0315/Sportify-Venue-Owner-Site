import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc,
  Timestamp 
} from 'firebase/firestore';
import { db } from '../firebase';

const TournamentManagement = ({ venueId, venueName, venueOwnerId }) => {
  const [tournaments, setTournaments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTournament, setEditingTournament] = useState(null);
  const [selectedTournament, setSelectedTournament] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    sport: 'Badminton',
    description: '',
    tournamentType: 'Single Elimination',
    format: 'Singles',
    startDate: '',
    endDate: '',
    registrationDeadline: '',
    maxParticipants: 16,
    entryFee: 0,
    prizePool: '',
    rules: '',
    requirements: '',
    location: '',
    status: 'upcoming'
  });

  useEffect(() => {
    loadTournaments();
  }, [venueId]);

  const loadTournaments = async () => {
  if (!venueId) return;
  setIsLoading(true);

  try {
    const tournamentsRef = collection(db, 'tournaments');
    const q = query(tournamentsRef, where('venueId', '==', venueId));
    const querySnapshot = await getDocs(q);
    const now = new Date();

    const tournamentsData = [];

    for (const docSnap of querySnapshot.docs) {
      const tournament = { id: docSnap.id, ...docSnap.data() };
      const startDate = tournament.startDate?.toDate();
      const endDate = tournament.endDate?.toDate();

      // If the tournament was manually cancelled, keep it cancelled.
      if (tournament.status !== 'cancelled') {
        let newStatus = tournament.status;

        if (startDate && endDate) {
          if (now < startDate) newStatus = 'upcoming';
          else if (now >= startDate && now <= endDate) newStatus = 'ongoing';
          else if (now > endDate) newStatus = 'completed';
        }

        if (newStatus !== tournament.status) {
          await updateDoc(doc(db, 'tournaments', tournament.id), {
            status: newStatus,
            updatedAt: Timestamp.now()
          });
          tournament.status = newStatus;
        }
      }

      tournamentsData.push(tournament);
    }

    setTournaments(tournamentsData);
  } catch (error) {
    console.error('Error loading tournaments:', error);
    alert('Failed to load tournaments');
  } finally {
    setIsLoading(false);
  }
};


  const loadRegistrations = async (tournamentId) => {
  try {
    const registrationsRef = collection(db, 'tournament_registrations');
    // ONLY SHOW CONFIRMED REGISTRATIONS (paid participants)
    const q = query(
      registrationsRef, 
      where('tournamentId', '==', tournamentId),
      where('status', '==', 'confirmed'),
      where('paymentStatus', '==', 'completed')
    );
    const querySnapshot = await getDocs(q);
    
    const registrationsData = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    setRegistrations(registrationsData);
  } catch (error) {
    console.error('Error loading registrations:', error);
  }
};

  const handleRemoveParticipant = async (registration, tournament) => {
  if (!window.confirm(`Remove ${registration.userName} from this tournament? This action cannot be undone.`)) {
    return;
  }

  try {
    // Delete the registration document
    await deleteDoc(doc(db, 'tournament_registrations', registration.id));

    // Decrement the participant count in the tournament
    const tournamentRef = doc(db, 'tournaments', tournament.id);
    await updateDoc(tournamentRef, {
      currentParticipants: tournament.currentParticipants - 1 >= 0 
        ? tournament.currentParticipants - 1 
        : 0,
      updatedAt: Timestamp.now()
    });

    alert('Participant removed successfully');
    
    // Reload registrations
    await loadRegistrations(tournament.id);
    
    // Refresh tournament list
    await loadTournaments();
  } catch (error) {
    console.error('Error removing participant:', error);
    alert('Failed to remove participant. Please try again.');
  }
};

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name || !formData.startDate || !formData.endDate) {
      alert('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    
    try {
      const tournamentData = {
        ...formData,
        venueId,
        venueName,
        venueOwnerId,
        startDate: Timestamp.fromDate(new Date(formData.startDate)),
        endDate: Timestamp.fromDate(new Date(formData.endDate)),
        registrationDeadline: Timestamp.fromDate(new Date(formData.registrationDeadline)),
        currentParticipants: 0,
        maxParticipants: parseInt(formData.maxParticipants),
        entryFee: parseFloat(formData.entryFee),
        isActive: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      };

      if (editingTournament) {
        await updateDoc(doc(db, 'tournaments', editingTournament.id), {
          ...tournamentData,
          updatedAt: Timestamp.now()
        });
        alert('Tournament updated successfully!');
      } else {
        await addDoc(collection(db, 'tournaments'), tournamentData);
        alert('Tournament created successfully!');
      }

      resetForm();
      setShowCreateModal(false);
      setEditingTournament(null);
      loadTournaments();
    } catch (error) {
      console.error('Error saving tournament:', error);
      alert('Failed to save tournament');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (tournamentId) => {
    if (!window.confirm('Are you sure you want to delete this tournament? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'tournaments', tournamentId));
      alert('Tournament deleted successfully');
      loadTournaments();
    } catch (error) {
      console.error('Error deleting tournament:', error);
      alert('Failed to delete tournament');
    }
  };

  const handleEdit = (tournament) => {
    setEditingTournament(tournament);
    setFormData({
      name: tournament.name,
      sport: tournament.sport,
      description: tournament.description || '',
      tournamentType: tournament.tournamentType,
      format: tournament.format,
      startDate: tournament.startDate?.toDate().toISOString().split('T')[0] || '',
      endDate: tournament.endDate?.toDate().toISOString().split('T')[0] || '',
      registrationDeadline: tournament.registrationDeadline?.toDate().toISOString().split('T')[0] || '',
      maxParticipants: tournament.maxParticipants,
      entryFee: tournament.entryFee,
      prizePool: tournament.prizePool || '',
      rules: tournament.rules || '',
      requirements: tournament.requirements || '',
      location: tournament.location || '',
      status: tournament.status
    });
    setShowCreateModal(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      sport: 'Badminton',
      description: '',
      tournamentType: 'Single Elimination',
      format: 'Singles',
      startDate: '',
      endDate: '',
      registrationDeadline: '',
      maxParticipants: 16,
      entryFee: 0,
      prizePool: '',
      rules: '',
      requirements: '',
      location: '',
      status: 'upcoming'
    });
  };

  // Add this function to TournamentManagement.jsx
const fixParticipantCounts = async () => {
  if (!window.confirm('This will recalculate participant counts for all tournaments. Continue?')) {
    return;
  }

  try {
    console.log('Starting participant count fix...');
    
    for (const tournament of tournaments) {
      // Count actual registrations
      const registrationsRef = collection(db, 'tournament_registrations');
      const q = query(registrationsRef, where('tournamentId', '==', tournament.id));
      const querySnapshot = await getDocs(q);
      const actualCount = querySnapshot.docs.length;

      // Update tournament with correct count
      await updateDoc(doc(db, 'tournaments', tournament.id), {
        currentParticipants: actualCount,
        updatedAt: Timestamp.now()
      });

      console.log(`Fixed ${tournament.name}: ${actualCount} participants`);
    }

    alert('Participant counts fixed successfully!');
    await loadTournaments();
  } catch (error) {
    console.error('Error fixing participant counts:', error);
    alert('Failed to fix participant counts');
  }
};

  const viewTournamentDetails = async (tournament) => {
    setSelectedTournament(tournament);
    await loadRegistrations(tournament.id);
  };

  const getStatusColor = (status) => {
  const colors = {
    upcoming: '#3b82f6',
    ongoing: '#10b981',
    completed: '#6b7280',
    cancelled: '#ef4444' // keep as red for label
  };
  return colors[status] || '#9ca3af';
};

const getStatusBgColor = (status) => {
  const colors = {
    upcoming: '#dbeafe',
    ongoing: '#d1fae5',
    completed: '#f3f4f6',
    cancelled: '#fee2e2' 
  };
  return colors[status] || '#f9fafb';
};


  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate();
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (isLoading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <div style={{
          width: '40px',
          height: '40px',
          border: '4px solid #f3f4f6',
          borderTop: '4px solid #10b981',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
          margin: '0 auto'
        }} />
        <p style={{ marginTop: '16px', color: '#6b7280' }}>Loading tournaments...</p>
      </div>
    );
  }

  if (selectedTournament) {
    return (
      <div>
        {/* Tournament Details View */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '24px'
        }}>
          <button
            onClick={() => setSelectedTournament(null)}
            style={{
              padding: '8px 16px',
              backgroundColor: 'white',
              border: '2px solid #e5e7eb',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontWeight: '600'
            }}
          >
            <span>←</span> Back to Tournaments
          </button>
          <h2 style={{ margin: 0 }}>{selectedTournament.name}</h2>
        </div>

        {/* Tournament Info Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
          marginBottom: '24px'
        }}>
          <div style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '12px',
            border: '1px solid #e5e7eb'
          }}>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '8px' }}>Total Registered</div>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#10b981' }}>
              {selectedTournament.currentParticipants || 0}
            </div>
            <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px' }}>
              of {selectedTournament.maxParticipants} max
            </div>
          </div>

          <div style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '12px',
            border: '1px solid #e5e7eb'
          }}>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '8px' }}>Entry Fee</div>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#f59e0b' }}>
              {selectedTournament.entryFee === 0 ? 'FREE' : `RM ${selectedTournament.entryFee}`}
            </div>
          </div>

          <div style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '12px',
            border: '1px solid #e5e7eb'
          }}>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '8px' }}>Status</div>
            <div style={{
              display: 'inline-block',
              padding: '6px 12px',
              backgroundColor: getStatusBgColor(selectedTournament.status),
              color: getStatusColor(selectedTournament.status),
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: '600',
              textTransform: 'capitalize'
            }}>
              {selectedTournament.status}
            </div>
          </div>

          <div style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '12px',
            border: '1px solid #e5e7eb'
          }}>
            <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '8px' }}>Start Date</div>
            <div style={{ fontSize: '16px', fontWeight: '600', color: '#1f2937' }}>
              {formatDate(selectedTournament.startDate)}
            </div>
          </div>
        </div>

        {/* Registered Participants */}
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          border: '1px solid #e5e7eb',
          overflow: 'hidden'
        }}>
          <div style={{ padding: '20px', borderBottom: '1px solid #e5e7eb' }}>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700' }}>
              Registered Participants ({registrations.length})
            </h3>
          </div>
          
          {registrations.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center' }}>
              <div style={{ fontSize: '48px', marginBottom: '12px' }}>👥</div>
              <p style={{ color: '#6b7280', margin: 0 }}>No participants yet</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
  <thead style={{ backgroundColor: '#f9fafb' }}>
    <tr>
      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
        #
      </th>
      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
        Name
      </th>
      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
        Email
      </th>
      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
        Phone
      </th>
      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
        Registered At
      </th>
      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
        Payment Status
      </th>
      {/* ADD THIS NEW COLUMN */}
      <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>
        Actions
      </th>
    </tr>
  </thead>
  <tbody>
    {registrations.map((registration, index) => (
      <tr key={registration.id} style={{ borderTop: '1px solid #e5e7eb' }}>
        <td style={{ padding: '16px', fontSize: '14px', color: '#1f2937', fontWeight: '600' }}>
          {index + 1}
        </td>
        <td style={{ padding: '16px', fontSize: '14px', color: '#1f2937', fontWeight: '600' }}>
          {registration.userName}
        </td>
        <td style={{ padding: '16px', fontSize: '14px', color: '#6b7280' }}>
          {registration.userEmail}
        </td>
        <td style={{ padding: '16px', fontSize: '14px', color: '#6b7280' }}>
          {registration.userPhone || 'N/A'}
        </td>
        <td style={{ padding: '16px', fontSize: '14px', color: '#6b7280' }}>
          {registration.registeredAt ? 
            new Date(registration.registeredAt.toDate()).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })
            : 'N/A'}
        </td>
        <td style={{ padding: '16px' }}>
          <span style={{
            padding: '4px 12px',
            backgroundColor: registration.paymentStatus === 'completed' || registration.paymentStatus === 'paid' 
              ? '#d1fae5' 
              : '#fef3c7',
            color: registration.paymentStatus === 'completed' || registration.paymentStatus === 'paid'
              ? '#065f46'
              : '#92400e',
            borderRadius: '12px',
            fontSize: '12px',
            fontWeight: '600',
            textTransform: 'capitalize'
          }}>
            {registration.paymentStatus}
          </span>
        </td>
        {/* ADD THIS NEW CELL */}
        <td style={{ padding: '16px', textAlign: 'center' }}>
          <button
            onClick={() => handleRemoveParticipant(registration, selectedTournament)}
            style={{
              padding: '6px 12px',
              backgroundColor: '#ef4444',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: '600',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.target.style.backgroundColor = '#dc2626';
            }}
            onMouseLeave={(e) => {
              e.target.style.backgroundColor = '#ef4444';
            }}
          >
            Remove
          </button>
        </td>
      </tr>
    ))}
  </tbody>
</table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: '24px'
}}>
  <div>
    <h2 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1f2937', margin: '0 0 8px 0' }}>
      Tournament Management
    </h2>
    <p style={{ fontSize: '14px', color: '#6b7280', margin: 0 }}>
      Create and manage tournaments for your venue
    </p>
  </div>
  <div style={{ display: 'flex', gap: '12px' }}>
    {/* ADD THIS BUTTON */}
    <button
      onClick={fixParticipantCounts}
      style={{
        padding: '12px 20px',
        backgroundColor: '#6366f1',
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
      Refresh
    </button>
    <button
      onClick={() => {
        resetForm();
        setEditingTournament(null);
        setShowCreateModal(true);
      }}
      style={{
        padding: '12px 24px',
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
      <span style={{ fontSize: '18px' }}>+</span> Create Tournament
    </button>
  </div>
</div>

      {/* Tournaments List */}
      {tournaments.length === 0 ? (
        <div style={{
          backgroundColor: 'white',
          borderRadius: '12px',
          border: '2px dashed #e5e7eb',
          padding: '60px 20px',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>🏆</div>
          <h3 style={{ color: '#6b7280', margin: '0 0 8px 0' }}>No Tournaments Yet</h3>
          <p style={{ color: '#9ca3af', margin: '0 0 24px 0' }}>
            Create your first tournament to get started
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            style={{
              padding: '12px 24px',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600'
            }}
          >
            Create Tournament
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '16px' }}>
          {tournaments.map(tournament => (
            <div key={tournament.id} style={{
              backgroundColor: 'white',
              borderRadius: '12px',
              border: '1px solid #e5e7eb',
              overflow: 'hidden',
              transition: 'all 0.2s ease'
            }}>
              <div style={{
  background: `linear-gradient(135deg, ${getStatusColor(tournament.status)}, ${getStatusColor(tournament.status)}dd)`,
  padding: '20px',
  color: 'white'
}}>


                <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                      <h3 style={{ margin: 0, fontSize: '20px', fontWeight: '700' }}>
                        {tournament.name}
                      </h3>
                      <span style={{
                        padding: '4px 12px',
                        backgroundColor: 'rgba(255, 255, 255, 0.2)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        fontWeight: '600',
                        textTransform: 'uppercase'
                      }}>
                        {tournament.status}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '16px', fontSize: '14px', opacity: 0.9 }}>
                      <span>🏸 {tournament.sport}</span>
                      <span>👥 {tournament.format}</span>
                      <span>📅 {formatDate(tournament.startDate)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ padding: '20px' }}>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '16px',
                  marginBottom: '20px'
                }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>
                      Participants
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: '700', color: '#1f2937' }}>
                      {tournament.currentParticipants || 0} / {tournament.maxParticipants}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>
                      Entry Fee
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: '700', color: '#f59e0b' }}>
                      {tournament.entryFee === 0 ? 'FREE' : `RM ${tournament.entryFee}`}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>
                      Registration Deadline
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>
                      {formatDate(tournament.registrationDeadline)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>
                      Type
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#1f2937' }}>
                      {tournament.tournamentType}
                    </div>
                  </div>
                </div>

                {tournament.description && (
                  <div style={{
                    padding: '12px',
                    backgroundColor: '#f9fafb',
                    borderRadius: '8px',
                    marginBottom: '16px'
                  }}>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px', fontWeight: '600' }}>
                      Description
                    </div>
                    <div style={{ fontSize: '14px', color: '#374151', lineHeight: '1.5' }}>
                      {tournament.description}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    onClick={() => viewTournamentDetails(tournament)}
                    style={{
                      flex: 1,
                      padding: '10px 16px',
                      backgroundColor: '#3b82f6',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '600',
                      fontSize: '14px'
                    }}
                  >
                    View Details & Participants
                  </button>
                  <button
                    onClick={() => handleEdit(tournament)}
                    style={{
                      padding: '10px 16px',
                      backgroundColor: '#f59e0b',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '600',
                      fontSize: '14px'
                    }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(tournament.id)}
                    style={{
                      padding: '10px 16px',
                      backgroundColor: '#ef4444',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontWeight: '600',
                      fontSize: '14px'
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {showCreateModal && (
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
            maxWidth: '800px',
            width: '100%',
            maxHeight: '90vh',
            overflow: 'auto'
          }}>
            <div style={{
              padding: '24px',
              borderBottom: '1px solid #e5e7eb',
              position: 'sticky',
              top: 0,
              backgroundColor: 'white',
              zIndex: 1
            }}>
              <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 'bold' }}>
                {editingTournament ? 'Edit Tournament' : 'Create New Tournament'}
              </h2>
            </div>

            <form onSubmit={handleSubmit} style={{ padding: '24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                {/* Tournament Name */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Tournament Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Summer Badminton Championship 2024"
                    required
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

                {/* Sport */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Sport *
                  </label>
                  <select
                    value={formData.sport}
                    onChange={(e) => setFormData({ ...formData, sport: e.target.value })}
                    required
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
                    <option value="Badminton">Badminton</option>
                    <option value="Football">Football</option>
                    <option value="Basketball">Basketball</option>
                    <option value="Pickleball">Pickleball</option>
                    <option value="Hockey">Hockey</option>
                    <option value="Tennis">Tennis</option>
                    <option value="Volleyball">Volleyball</option>
                  </select>
                </div>

                {/* Format */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Format *
                  </label>
                  <select
                    value={formData.format}
                    onChange={(e) => setFormData({ ...formData, format: e.target.value })}
                    required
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
                    <option value="Singles">Singles</option>
                    <option value="Doubles">Doubles</option>
                    <option value="Team">Team</option>
                    <option value="Mixed">Mixed</option>
                  </select>
                </div>

                {/* Tournament Type */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Tournament Type *
                  </label>
                  <select
                    value={formData.tournamentType}
                    onChange={(e) => setFormData({ ...formData, tournamentType: e.target.value })}
                    required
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
                    <option value="Single Elimination">Single Elimination</option>
                    <option value="Double Elimination">Double Elimination</option>
                    <option value="Round Robin">Round Robin</option>
                    <option value="League">League</option>
                  </select>
                </div>

                {/* Max Participants */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Max Participants *
                  </label>
                  <input
                    type="number"
                    value={formData.maxParticipants}
                    onChange={(e) => setFormData({ ...formData, maxParticipants: e.target.value })}
                    min="2"
                    required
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

                {/* Start Date */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    required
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

                {/* End Date */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    required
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

                {/* Registration Deadline */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Registration Deadline *
                  </label>
                  <input
                    type="date"
                    value={formData.registrationDeadline}
                    onChange={(e) => setFormData({ ...formData, registrationDeadline: e.target.value })}
                    required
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

                {/* Entry Fee */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Entry Fee (RM) *
                  </label>
                  <input
                    type="number"
                    value={formData.entryFee}
                    onChange={(e) => setFormData({ ...formData, entryFee: e.target.value })}
                    min="0"
                    step="0.01"
                    required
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
                  <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                    Set to 0 for free tournaments
                  </div>
                </div>

                {/* Prize Pool */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Prize Pool (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.prizePool}
                    onChange={(e) => setFormData({ ...formData, prizePool: e.target.value })}
                    placeholder="e.g., RM 5000 cash prize"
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

                {/* Status */}
                <div>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Status *
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    required
                    disabled={!editingTournament} // Disable for new tournaments
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '2px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                      backgroundColor: editingTournament ? 'white' : '#f9fafb',
                      cursor: editingTournament ? 'pointer' : 'not-allowed',
                      opacity: editingTournament ? 1 : 0.7
                    }}
                  >
                    <option value="upcoming">Upcoming</option>
                    {editingTournament && (
                      <>
                        <option value="ongoing">Ongoing</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </>
                    )}
                  </select>
                  {!editingTournament && (
                    <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                      New tournaments are automatically set to "Upcoming"
                    </div>
                  )}
                </div>

                {/* Location */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Location
                  </label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="Tournament location"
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

                {/* Description */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe your tournament..."
                    rows="4"
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '2px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                      fontFamily: 'inherit',
                      resize: 'vertical'
                    }}
                  />
                </div>

                {/* Rules */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Rules & Regulations
                  </label>
                  <textarea
                    value={formData.rules}
                    onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
                    placeholder="Tournament rules and regulations..."
                    rows="4"
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '2px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                      fontFamily: 'inherit',
                      resize: 'vertical'
                    }}
                  />
                </div>

                {/* Requirements */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{
                    display: 'block',
                    marginBottom: '8px',
                    fontWeight: '600',
                    color: '#374151',
                    fontSize: '14px'
                  }}>
                    Requirements
                  </label>
                  <textarea
                    value={formData.requirements}
                    onChange={(e) => setFormData({ ...formData, requirements: e.target.value })}
                    placeholder="What participants need to bring or requirements..."
                    rows="3"
                    style={{
                      width: '100%',
                      padding: '12px',
                      border: '2px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                      fontFamily: 'inherit',
                      resize: 'vertical'
                    }}
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{
                display: 'flex',
                gap: '12px',
                marginTop: '24px',
                paddingTop: '24px',
                borderTop: '1px solid #e5e7eb'
              }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setEditingTournament(null);
                    resetForm();
                  }}
                  disabled={isSubmitting}
                  style={{
                    flex: 1,
                    padding: '12px 24px',
                    backgroundColor: 'white',
                    color: '#374151',
                    border: '2px solid #e5e7eb',
                    borderRadius: '8px',
                    cursor: isSubmitting ? 'not-allowed' : 'pointer',
                    fontWeight: '600',
                    fontSize: '14px'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  style={{
                    flex: 2,
                    padding: '12px 24px',
                    backgroundColor: isSubmitting ? '#9ca3af' : '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    cursor: isSubmitting ? 'not-allowed' : 'pointer',
                    fontWeight: '600',
                    fontSize: '14px'
                  }}
                >
                  {isSubmitting 
                    ? (editingTournament ? 'Updating...' : 'Creating...') 
                    : (editingTournament ? 'Update Tournament' : 'Create Tournament')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export { TournamentManagement };