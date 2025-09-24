import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../hooks/useAuth';



const ProfileManagement = () => {
  const [profile, setProfile] = useState({ fullName: '', email: '', phoneNumber: '', role: '' });
  const [editingProfile, setEditingProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [isCustomer, setIsCustomer] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const { user, setUser, logout } = useAuth ? useAuth() : { user: null, setUser: null, logout: null };
  const navigate = useNavigate();

  // Fetch profile on mount
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setMessage('');
      try {
        // Try customer endpoint first
        let profRes;
        try {
          profRes = await apiClient.get('/api/customer/profile');
        } catch (err) {
          if (err.message && err.message.toLowerCase().includes('404')) {
            profRes = null;
          } else {
            throw err;
          }
        }
        if (profRes && profRes.success && profRes.customer) {
          // Transform backend data to match frontend expectations
          const customerData = profRes.customer;
          setProfile({
            fullName: customerData.FullName || '',
            email: customerData.Email || '',
            phoneNumber: customerData.PhoneNumber || '',
            role: 'Customer'
          });
          setIsCustomer(true);
        } else {
          // Not a customer, try user endpoint
          let userRes;
          try {
            userRes = await apiClient.get('/api/user/profile');
          } catch (err) {
            setMessage('Failed to load profile.');
            setIsCustomer(false);
            return;
          }
          if (userRes && userRes.success && userRes.user) {
            // Transform backend data to match frontend expectations
            const userData = userRes.user;
            setProfile({
              fullName: userData.fullName || '',
              email: userData.email || '',
              phoneNumber: userData.phoneNumber || '',
              role: userData.role || ''
            });
            setIsCustomer(false);
          } else {
            setMessage('Failed to load profile.');
            setIsCustomer(false);
          }
        }
      } catch (err) {
        setMessage('Failed to load profile.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Profile update
  const handleProfileChange = e => {
    setProfile({ ...profile, [e.target.name]: e.target.value });
  };
  const handleProfileUpdate = async e => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    try {
      if (isCustomer) {
        const res = await apiClient.put('/api/customer/profile', {
          fullName: profile.fullName,
          email: profile.email,
          phoneNumber: profile.phoneNumber
        });
        if (res.success) setMessage('Profile updated successfully.');
        else setMessage(res.message || 'Failed to update profile.');
      } else {
        const res = await apiClient.put('/api/user/profile', {
          fullName: profile.fullName,
          email: profile.email
        });
        if (res.success) setMessage('Profile updated successfully.');
        else setMessage(res.message || 'Failed to update profile.');
      }
      setEditingProfile(false);
    } catch (err) {
      setMessage('Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };



  // Logout function
  const handleLogout = async () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    try {
      // Call backend logout endpoint
      await apiClient.post('/logout');
    } catch (error) {
      console.error('Backend logout failed:', error);
    } finally {
      // Always call frontend logout to clear local state
      if (logout) {
        logout();
      }
      // Redirect to login page
      navigate('/login');
    }
  };

  const cancelLogout = () => {
    setShowLogoutModal(false);
  };

  // Layout
  return (
    <div className="profile-management modern-account-page">
      <div className="account-section-card">
        <h2 className="section-title">Profile</h2>
        <form className="profile-form-grid" onSubmit={handleProfileUpdate}>
          <div className="form-row-2col">
            <div>
              <label className="form-label">Email</label>
              <input className="form-input" name="email" type="email" value={profile.email || ''} onChange={handleProfileChange} disabled={loading || !editingProfile} required />
            </div>
            <div>
              <label className="form-label">Phone Number</label>
              <input className="form-input" name="phoneNumber" value={profile.phoneNumber || ''} onChange={handleProfileChange} disabled={loading || !editingProfile} required={isCustomer} />
            </div>
          </div>
          <div className="form-row-2col">
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
              {editingProfile ? (
                <>
                  <button type="submit" className="btn btn-primary btn-block" disabled={loading}>Save</button>
                  <button type="button" className="btn btn-secondary btn-block" onClick={() => { setEditingProfile(false); }}>Cancel</button>
                </>
              ) : (
                <button type="button" className="btn btn-primary btn-block" onClick={() => setEditingProfile(true)}>Edit Profile</button>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* Logout Section */}
      <div className="account-section-card" style={{ marginTop: 32 }}>
        <h2 className="section-title">Account Actions</h2>
        <div style={{ 
          padding: '24px', 
          background: '#f8f9fa', 
          border: '1px solid #e9ecef', 
          borderRadius: '12px',
          textAlign: 'center'
        }}>
          <p style={{ 
            margin: '0 0 20px 0', 
            color: '#6c757d', 
            fontSize: '14px' 
          }}>
            Click the button below to securely log out of your account.
          </p>
          <button 
            onClick={handleLogout}
            className="logout-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: 'linear-gradient(135deg, #e74c3c 0%, #c0392b 100%)',
              color: '#fff',
              padding: '12px 24px',
              border: 'none',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              boxShadow: '0 2px 4px rgba(231, 76, 60, 0.2)'
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16,17 21,12 16,7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </div>

      {message && <div className="form-message" style={{ color: message.includes('fail') ? 'red' : 'green', marginTop: 16 }}>{message}</div>}

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="modal-overlay" onClick={cancelLogout}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Confirm Logout</h3>
              <button 
                className="modal-close-btn" 
                onClick={cancelLogout}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <div className="modal-icon">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                  <polyline points="16,17 21,12 16,7"/>
                  <line x1="21" y1="12" x2="9" y2="12"/>
                </svg>
              </div>
              <p className="modal-message">
                Are you sure you want to log out of your account?
              </p>
              <p className="modal-subtitle">
                You will need to log in again to access your account.
              </p>
            </div>
            <div className="modal-actions">
              <button 
                className="btn btn-secondary modal-btn"
                onClick={cancelLogout}
              >
                Cancel
              </button>
              <button 
                className="btn btn-danger modal-btn"
                onClick={confirmLogout}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileManagement; 