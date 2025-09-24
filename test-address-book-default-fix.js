// Test script to verify address book default functionality fix
const fetch = require('node-fetch');

async function testAddressBookDefaultFix() {
  console.log('Testing Address Book Default Functionality Fix...\n');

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

    // Test 2: Find a non-default address to test with
    const nonDefaultAddress = addressesData.addresses.find(addr => !addr.IsDefault);
    if (!nonDefaultAddress) {
      console.log('All addresses are already default. Please add another address to test.');
      return;
    }

    console.log('\n2. Testing "Set as Default" functionality...');
    console.log('Setting address as default:', nonDefaultAddress.AddressID);

    // Test 3: Set the non-default address as default
    const setDefaultRes = await fetch(`http://localhost:5000/api/customer/addresses/${nonDefaultAddress.AddressID}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify({
        label: nonDefaultAddress.Label,
        houseNumber: nonDefaultAddress.HouseNumber,
        street: nonDefaultAddress.Street,
        barangay: nonDefaultAddress.Barangay,
        city: nonDefaultAddress.City,
        province: nonDefaultAddress.Province,
        region: nonDefaultAddress.Region,
        postalCode: nonDefaultAddress.PostalCode,
        country: nonDefaultAddress.Country,
        isDefault: true
      })
    });
    const setDefaultData = await setDefaultRes.json();
    console.log('Set Default Result:', setDefaultData);

    // Test 4: Verify the change by fetching addresses again
    console.log('\n3. Verifying the change...');
    const verifyRes = await fetch('http://localhost:5000/api/customer/addresses', {
      credentials: 'include'
    });
    const verifyData = await verifyRes.json();
    console.log('Updated addresses:', verifyData);

    // Test 5: Check if the default status is correct
    if (verifyData.success) {
      const updatedAddress = verifyData.addresses.find(addr => addr.AddressID === nonDefaultAddress.AddressID);
      const defaultAddresses = verifyData.addresses.filter(addr => addr.IsDefault);
      
      console.log('\n4. Verification Results:');
      console.log(`- Target address (${nonDefaultAddress.AddressID}) is default: ${updatedAddress?.IsDefault}`);
      console.log(`- Total default addresses: ${defaultAddresses.length}`);
      console.log(`- All other addresses are non-default: ${verifyData.addresses.filter(addr => addr.AddressID !== nonDefaultAddress.AddressID).every(addr => !addr.IsDefault)}`);
      
      if (updatedAddress?.IsDefault && defaultAddresses.length === 1) {
        console.log('\n✅ SUCCESS: Address book default functionality is working correctly!');
        console.log('The address should now display with the "Default" badge and no "Set as Default" button.');
      } else {
        console.log('\n❌ FAILURE: Address book default functionality is not working correctly.');
      }
    }

  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testAddressBookDefaultFix(); 