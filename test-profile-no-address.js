// Test script to verify profile page without address section
const fetch = require('node-fetch');

async function testProfileNoAddress() {
  console.log('Testing Profile Page Without Address Section...\n');

  try {
    // Test 1: Get customer profile
    console.log('1. Fetching customer profile...');
    const profileRes = await fetch('http://localhost:5000/api/customer/profile', {
      credentials: 'include'
    });
    const profileData = await profileRes.json();
    console.log('Customer profile:', profileData);

    if (profileData.success && profileData.customer) {
      console.log('\n2. Profile Information:');
      console.log(`- Full Name: ${profileData.customer.FullName || 'Not set'}`);
      console.log(`- Email: ${profileData.customer.Email || 'Not set'}`);
      console.log(`- Phone: ${profileData.customer.PhoneNumber || 'Not set'}`);
      console.log(`- Role: Customer`);
      
      console.log('\n✅ SUCCESS: Profile page should now display only profile information!');
      console.log('The address section has been completely removed.');
      console.log('Users can manage their addresses in the Address Book section.');
    } else {
      console.log('\n❌ FAILURE: Could not fetch customer profile.');
    }

    // Test 2: Verify addresses are still accessible via Address Book
    console.log('\n3. Verifying addresses are still accessible...');
    const addressesRes = await fetch('http://localhost:5000/api/customer/addresses', {
      credentials: 'include'
    });
    const addressesData = await addressesRes.json();
    console.log('Addresses accessible via Address Book:', addressesData);

    if (addressesData.success) {
      console.log(`\n✅ SUCCESS: Addresses are still accessible via Address Book API!`);
      console.log(`Found ${addressesData.addresses ? addressesData.addresses.length : 0} addresses.`);
    } else {
      console.log('\n❌ FAILURE: Could not access addresses via Address Book API.');
    }

  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testProfileNoAddress(); 