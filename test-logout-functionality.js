// Test script to verify logout functionality
const fetch = require('node-fetch');

async function testLogoutFunctionality() {
  console.log('Testing Logout Functionality...\n');

  try {
    // Test 1: Check if user is currently logged in
    console.log('1. Checking current authentication status...');
    const profileRes = await fetch('http://localhost:5000/api/customer/profile', {
      credentials: 'include'
    });
    
    if (profileRes.ok) {
      const profileData = await profileRes.json();
      console.log('✅ User is currently logged in');
      console.log(`- Email: ${profileData.customer?.Email || 'Unknown'}`);
      console.log(`- Name: ${profileData.customer?.FullName || 'Unknown'}`);
    } else {
      console.log('❌ User is not logged in');
      console.log('Please log in first to test logout functionality.');
      return;
    }

    // Test 2: Test logout endpoint
    console.log('\n2. Testing logout endpoint...');
    const logoutRes = await fetch('http://localhost:5000/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include'
    });

    if (logoutRes.ok) {
      console.log('✅ Logout endpoint responded successfully');
      const logoutData = await logoutRes.json();
      console.log('Logout response:', logoutData);
    } else {
      console.log('❌ Logout endpoint failed');
      console.log('Status:', logoutRes.status);
      console.log('Status Text:', logoutRes.statusText);
    }

    // Test 3: Verify user is logged out
    console.log('\n3. Verifying logout was successful...');
    const verifyRes = await fetch('http://localhost:5000/api/customer/profile', {
      credentials: 'include'
    });

    if (verifyRes.ok) {
      console.log('❌ User is still logged in - logout may have failed');
    } else {
      console.log('✅ User successfully logged out');
      console.log('Status:', verifyRes.status);
      console.log('Status Text:', verifyRes.statusText);
    }

    console.log('\n📋 Logout Functionality Summary:');
    console.log('- Backend logout endpoint: /logout (POST)');
    console.log('- Frontend logout function: useAuth().logout()');
    console.log('- Session cleanup: Backend destroys session');
    console.log('- Local storage cleanup: Frontend clears token and user data');
    console.log('- Redirect: Frontend navigates to /login');

  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testLogoutFunctionality(); 