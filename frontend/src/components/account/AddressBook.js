import React, { useEffect, useState } from 'react';
import apiClient from '../../services/apiClient';

const AddressBook = () => {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [formData, setFormData] = useState({
    label: '',
    houseNumber: '',
    street: '',
    barangay: '',
    city: '',
    province: '',
    region: '',
    postalCode: '',
    country: 'Philippines',
    isDefault: false
  });

  useEffect(() => {
    fetchAddresses();
  }, []);

  const fetchAddresses = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/api/customer/addresses');
      if (res.success && Array.isArray(res.addresses)) {
        setAddresses(res.addresses);
      } else {
        setAddresses([]);
      }
    } catch (err) {
      setError('Failed to load addresses.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      label: '',
      houseNumber: '',
      street: '',
      barangay: '',
      city: '',
      province: '',
      region: '',
      postalCode: '',
      country: 'Philippines',
      isDefault: false
    });
    setEditingAddress(null);
    setShowAddForm(false);
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const payload = { ...formData };
      
      if (editingAddress) {
        // Update existing address
        const res = await apiClient.put(`/api/customer/addresses/${editingAddress.AddressID}`, payload);
        if (res.success) {
          await fetchAddresses();
          resetForm();
        } else {
          setError(res.message || 'Failed to update address.');
        }
      } else {
        // Add new address
        if (addresses.length >= 2) {
          setError('You can only have up to 2 addresses.');
          setLoading(false);
          return;
        }
        const res = await apiClient.post('/api/customer/addresses', payload);
        if (res.success) {
          await fetchAddresses();
          resetForm();
        } else {
          setError(res.message || 'Failed to add address.');
        }
      }
    } catch (err) {
      setError('Failed to save address.');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (address) => {
    console.log('Editing address:', address); // Debug log
    setEditingAddress(address);
    setFormData({
      label: address.Label || '',
      houseNumber: address.HouseNumber || '',
      street: address.Street || '',
      barangay: address.Barangay || '',
      city: address.City || '',
      province: address.Province || '',
      region: address.Region || '',
      postalCode: address.PostalCode || '',
      country: address.Country || 'Philippines',
      isDefault: address.IsDefault || false
    });
    setShowAddForm(true);
  };

  const handleDelete = async (addressId) => {
    if (!window.confirm('Are you sure you want to delete this address?')) {
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.delete(`/api/customer/addresses/${addressId}`);
      if (res.success) {
        await fetchAddresses();
      } else {
        setError(res.message || 'Failed to delete address.');
      }
    } catch (err) {
      setError('Failed to delete address.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetDefault = async (addressId) => {
    setLoading(true);
    try {
      // Find the address to set as default
      const addressToUpdate = addresses.find(addr => addr.AddressID === addressId);
      if (!addressToUpdate) {
        setError('Address not found.');
        return;
      }

      // Update the address to set it as default
      // The backend will automatically handle setting other addresses to non-default
      const res = await apiClient.put(`/api/customer/addresses/${addressId}`, {
        label: addressToUpdate.Label,
        houseNumber: addressToUpdate.HouseNumber,
        street: addressToUpdate.Street,
        barangay: addressToUpdate.Barangay,
        city: addressToUpdate.City,
        province: addressToUpdate.Province,
        region: addressToUpdate.Region,
        postalCode: addressToUpdate.PostalCode,
        country: addressToUpdate.Country,
        isDefault: true
      });

      if (res.success) {
        await fetchAddresses();
      } else {
        setError(res.message || 'Failed to set default address.');
      }
    } catch (err) {
      setError('Failed to set default address.');
    } finally {
      setLoading(false);
    }
  };

  const formatAddress = (addr) => {
    const parts = [
      addr.HouseNumber,
      addr.Street,
      addr.Barangay,
      addr.City,
      addr.Province,
      addr.Region,
      addr.PostalCode,
      addr.Country
    ].filter(Boolean);
    
    return parts.join(', ');
  };

  if (loading && !addresses.length) {
    return <div className="address-book-loading">Loading addresses...</div>;
  }

  return (
    <div>
      {/* Header with Add Button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h3 style={{ margin: 0, fontSize: '1.5rem', fontWeight: '600', color: '#333' }}>Address Book</h3>
        {addresses.length < 2 && !showAddForm && (
          <button 
            className="btn btn-primary"
            onClick={() => setShowAddForm(true)}
            style={{ padding: '10px 20px', fontSize: '14px' }}
          >
            Add New Address
          </button>
        )}
      </div>

      {error && <div className="address-book-error">{error}</div>}

      {/* Add/Edit Form */}
      {showAddForm && (
        <div style={{ 
          background: '#f8f9fa', 
          border: '1px solid #e0e0e0', 
          borderRadius: '8px', 
          padding: '24px', 
          marginBottom: '24px' 
        }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            marginBottom: '20px',
            paddingBottom: '12px',
            borderBottom: '1px solid #e0e0e0'
          }}>
            <h4 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '600' }}>
              {editingAddress ? 'Edit Address' : 'Add New Address'}
            </h4>
            <button 
              onClick={resetForm}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '20px',
                cursor: 'pointer',
                color: '#666',
                padding: '4px'
              }}
            >
              ×
            </button>
          </div>
          
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#444' }}>
                  Address Title *
                </label>
                <input
                  type="text"
                  name="label"
                  value={formData.label}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="e.g., Home, Office"
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#444' }}>
                  House/Building Number
                </label>
                <input
                  type="text"
                  name="houseNumber"
                  value={formData.houseNumber}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="e.g., 123, Unit 4A"
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#444' }}>
                Street Address *
              </label>
              <input
                type="text"
                name="street"
                value={formData.street}
                onChange={handleInputChange}
                className="form-input"
                placeholder="e.g., P. Dela Cruz Street"
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#444' }}>
                  Barangay
                </label>
                <input
                  type="text"
                  name="barangay"
                  value={formData.barangay}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="e.g., Barangay San Bartolome"
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#444' }}>
                  City *
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="e.g., Quezon City"
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#444' }}>
                  Province
                </label>
                <input
                  type="text"
                  name="province"
                  value={formData.province}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="e.g., Metro Manila"
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#444' }}>
                  Region
                </label>
                <input
                  type="text"
                  name="region"
                  value={formData.region}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="e.g., NCR"
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#444' }}>
                  Postal Code
                </label>
                <input
                  type="text"
                  name="postalCode"
                  value={formData.postalCode}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="e.g., 1116"
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '600', color: '#444' }}>
                  Country
                </label>
                <input
                  type="text"
                  name="country"
                  value={formData.country}
                  onChange={handleInputChange}
                  className="form-input"
                  placeholder="e.g., Philippines"
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="checkbox"
                name="isDefault"
                checked={formData.isDefault}
                onChange={handleInputChange}
                id="isDefault"
              />
              <label htmlFor="isDefault" style={{ fontWeight: '500', color: '#444', cursor: 'pointer' }}>
                Set as default address
              </label>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                {loading ? 'Saving...' : (editingAddress ? 'Update Address' : 'Add Address')}
              </button>
              <button type="button" className="btn btn-secondary btn-block" onClick={resetForm}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Address List */}
      {!showAddForm && (
        <div className="address-book-list modern-address-book">
          {addresses.length === 0 ? (
            <div className="address-book-empty">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
              <h3>No addresses saved</h3>
              <p>Add your first address to get started with faster checkout.</p>
            </div>
          ) : (
            addresses.map(addr => (
              <div key={addr.AddressID} className="address-card-modern">
                <div className="address-label-row">
                  <span className="address-label">{addr.Label || 'Address'}</span>
                  {addr.IsDefault ? <span className="address-default-badge">Default</span> : null}
                </div>
                <div className="address-details">
                  {formatAddress(addr)}
                </div>
                <div style={{ 
                  display: 'flex', 
                  gap: '8px', 
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: '1px solid #f0f0f0'
                }}>
                  {!addr.IsDefault && (
                    <button 
                      onClick={() => handleSetDefault(addr.AddressID)}
                      disabled={loading}
                      style={{
                        padding: '6px 12px',
                        fontSize: '12px',
                        background: 'transparent',
                        color: '#f7b500',
                        border: '1px solid #f7b500',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontWeight: '500'
                      }}
                    >
                      Set as Default
                    </button>
                  )}
                  <button 
                    onClick={() => handleEdit(addr)}
                    disabled={loading}
                    style={{
                      padding: '6px 12px',
                      fontSize: '12px',
                      background: 'transparent',
                      color: '#666',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontWeight: '500'
                    }}
                  >
                    Edit
                  </button>
                  <button 
                    onClick={() => handleDelete(addr.AddressID)}
                    disabled={loading}
                    style={{
                      padding: '6px 12px',
                      fontSize: '12px',
                      background: 'transparent',
                      color: '#e74c3c',
                      border: '1px solid #e74c3c',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontWeight: '500'
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default AddressBook; 