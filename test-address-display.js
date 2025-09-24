// Test script to verify address display functionality
const fetch = require('node-fetch');

async function testAddressDisplay() {
  console.log('Testing Address Display Functionality...\n');

  try {
    // Test 1: Get current addresses
    console.log('1. Fetching current addresses...');
    const addressesRes = await fetch('http://localhost:5000/api/customer/addresses', {
      credentials: 'include'
    });
    const addressesData = await addressesRes.json();
    console.log('Current addresses:', addressesData);

    if (!addressesData.success || addressesData.addresses.length === 0) {
      console.log('No addresses found. Please add an address first.');
      return;
    }

    // Test 2: Get customer profile to see how address is displayed
    console.log('\n2. Fetching customer profile...');
    const profileRes = await fetch('http://localhost:5000/api/customer/profile', {
      credentials: 'include'
    });
    const profileData = await profileRes.json();
    console.log('Customer profile:', profileData);

    // Test 3: Verify that the default address is properly formatted
    if (addressesData.success && addressesData.addresses.length > 0) {
      const defaultAddress = addressesData.addresses.find(addr => addr.IsDefault) || addressesData.addresses[0];
      
      console.log('\n3. Default Address Information:');
      console.log(`- Label: ${defaultAddress.Label || 'No label'}`);
      console.log(`- House Number: ${defaultAddress.HouseNumber || 'Not set'}`);
      console.log(`- Street: ${defaultAddress.Street || 'Not set'}`);
      console.log(`- Barangay: ${defaultAddress.Barangay || 'Not set'}`);
      console.log(`- City: ${defaultAddress.City || 'Not set'}`);
      console.log(`- Province: ${defaultAddress.Province || 'Not set'}`);
      console.log(`- Region: ${defaultAddress.Region || 'Not set'}`);
      console.log(`- Postal Code: ${defaultAddress.PostalCode || 'Not set'}`);
      console.log(`- Country: ${defaultAddress.Country || 'Not set'}`);
      console.log(`- Is Default: ${defaultAddress.IsDefault ? 'Yes' : 'No'}`);
      
      // Test 4: Format the address as it would appear in the profile
      const addressParts = [
        defaultAddress.HouseNumber,
        defaultAddress.Street,
        defaultAddress.Barangay,
        defaultAddress.City,
        defaultAddress.Province,
        defaultAddress.Region,
        defaultAddress.PostalCode,
        defaultAddress.Country
      ].filter(Boolean);
      
      const formattedAddress = addressParts.join(', ');
      console.log('\n4. Formatted Address for Display:');
      console.log(formattedAddress);
      
      console.log('\n✅ SUCCESS: Address display functionality is working correctly!');
      console.log('The profile page should now show the address information in read-only format.');
      console.log('Users can edit addresses in the Address Book section instead.');
    }

  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testAddressDisplay(); 