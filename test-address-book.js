const apiClient = require('./frontend/src/services/apiClient');

async function testAddressBook() {
  console.log('Testing Address Book Functionality...\n');

  try {
    // Test 1: Get addresses
    console.log('1. Fetching addresses...');
    const addressesRes = await fetch('http://localhost:5000/api/customer/addresses', {
      credentials: 'include'
    });
    const addressesData = await addressesRes.json();
    console.log('Addresses:', addressesData);

    // Test 2: Add first address
    console.log('\n2. Adding first address...');
    const addAddress1Res = await fetch('http://localhost:5000/api/customer/addresses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify({
        label: 'Home',
        houseNumber: '123',
        street: 'Main Street',
        barangay: 'Barangay San Bartolome',
        city: 'Quezon City',
        province: 'Metro Manila',
        region: 'NCR',
        postalCode: '1116',
        country: 'Philippines',
        isDefault: true
      })
    });
    const addAddress1Data = await addAddress1Res.json();
    console.log('Add Address 1 Result:', addAddress1Data);

    // Test 3: Add second address
    console.log('\n3. Adding second address...');
    const addAddress2Res = await fetch('http://localhost:5000/api/customer/addresses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify({
        label: 'Office',
        houseNumber: '456',
        street: 'Business Avenue',
        barangay: 'Barangay Central',
        city: 'Makati City',
        province: 'Metro Manila',
        region: 'NCR',
        postalCode: '1200',
        country: 'Philippines',
        isDefault: false
      })
    });
    const addAddress2Data = await addAddress2Res.json();
    console.log('Add Address 2 Result:', addAddress2Data);

    // Test 4: Get addresses again to see both
    console.log('\n4. Fetching addresses again...');
    const addressesRes2 = await fetch('http://localhost:5000/api/customer/addresses', {
      credentials: 'include'
    });
    const addressesData2 = await addressesRes2.json();
    console.log('Updated Addresses:', addressesData2);

    // Test 5: Set second address as default
    if (addressesData2.success && addressesData2.addresses.length > 1) {
      const secondAddress = addressesData2.addresses[1];
      console.log('\n5. Setting second address as default...');
      const setDefaultRes = await fetch(`http://localhost:5000/api/customer/addresses/${secondAddress.AddressID}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          ...secondAddress,
          isDefault: true
        })
      });
      const setDefaultData = await setDefaultRes.json();
      console.log('Set Default Result:', setDefaultData);

      // Test 6: Get addresses to verify default changed
      console.log('\n6. Fetching addresses to verify default change...');
      const addressesRes3 = await fetch('http://localhost:5000/api/customer/addresses', {
        credentials: 'include'
      });
      const addressesData3 = await addressesRes3.json();
      console.log('Final Addresses:', addressesData3);
    }

  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testAddressBook();
