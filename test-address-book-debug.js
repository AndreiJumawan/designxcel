// Debug script for Address Book functionality
// Run this in the browser console when logged in as a customer

async function debugAddressBook() {
  console.log('=== Address Book Debug ===');
  
  try {
    // Test 1: Get current addresses
    console.log('1. Fetching current addresses...');
    const addressesRes = await fetch('/api/customer/addresses', {
      credentials: 'include'
    });
    const addressesData = await addressesRes.json();
    console.log('Current addresses:', addressesData);
    
    if (addressesData.success && addressesData.addresses.length > 0) {
      const firstAddress = addressesData.addresses[0];
      console.log('First address details:', firstAddress);
      
      // Test 2: Test edit functionality
      console.log('2. Testing edit functionality...');
      const editPayload = {
        label: firstAddress.Label || 'Home',
        houseNumber: firstAddress.HouseNumber || '123',
        street: firstAddress.Street || 'Test Street',
        barangay: firstAddress.Barangay || 'Test Barangay',
        city: firstAddress.City || 'Test City',
        province: firstAddress.Province || 'Test Province',
        region: firstAddress.Region || 'Test Region',
        postalCode: firstAddress.PostalCode || '1234',
        country: firstAddress.Country || 'Philippines',
        isDefault: firstAddress.IsDefault || false
      };
      
      console.log('Edit payload:', editPayload);
      
      const editRes = await fetch(`/api/customer/addresses/${firstAddress.AddressID}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(editPayload)
      });
      
      const editData = await editRes.json();
      console.log('Edit response:', editData);
      
      // Test 3: Fetch addresses again to verify
      console.log('3. Fetching addresses after edit...');
      const addressesRes2 = await fetch('/api/customer/addresses', {
        credentials: 'include'
      });
      const addressesData2 = await addressesRes2.json();
      console.log('Updated addresses:', addressesData2);
      
    } else {
      console.log('No addresses found. Testing add functionality...');
      
      // Test 4: Add new address
      const addPayload = {
        label: 'Test Home',
        houseNumber: '123',
        street: 'Test Street',
        barangay: 'Test Barangay',
        city: 'Test City',
        province: 'Test Province',
        region: 'Test Region',
        postalCode: '1234',
        country: 'Philippines',
        isDefault: true
      };
      
      console.log('Add payload:', addPayload);
      
      const addRes = await fetch('/api/customer/addresses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify(addPayload)
      });
      
      const addData = await addRes.json();
      console.log('Add response:', addData);
    }
    
  } catch (error) {
    console.error('Debug failed:', error);
  }
}

// Run the debug
debugAddressBook();
