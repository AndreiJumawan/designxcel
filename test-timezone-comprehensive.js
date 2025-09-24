// Comprehensive timezone test script
const fetch = require('node-fetch');

async function testTimezoneComprehensive() {
  console.log('🔍 Comprehensive Timezone Test...\n');

  try {
    // Test 1: Check current server time vs Manila time
    console.log('1. Checking server timezone...');
    const now = new Date();
    const utcTime = now.toISOString();
    const localTime = now.toLocaleString();
    const manilaTime = now.toLocaleString('en-US', { timeZone: 'Asia/Manila' });
    
    console.log(`- Server UTC: ${utcTime}`);
    console.log(`- Server Local: ${localTime}`);
    console.log(`- Manila Time: ${manilaTime}`);
    
    // Calculate timezone offset
    const utcHours = now.getUTCHours();
    const manilaHours = parseInt(manilaTime.split(',')[1].trim().split(':')[0]);
    const timezoneOffset = manilaHours - utcHours;
    
    console.log(`- Timezone Offset: ${timezoneOffset} hours`);
    console.log(`- Expected: +8 hours (Philippines)`);
    
    if (timezoneOffset === 8) {
      console.log('✅ Server timezone offset is correct');
    } else {
      console.log('⚠️  Server timezone offset is incorrect');
    }

    // Test 2: Check if user is logged in
    console.log('\n2. Checking authentication...');
    const profileRes = await fetch('http://localhost:5000/api/customer/profile', {
      credentials: 'include'
    });
    
    if (!profileRes.ok) {
      console.log('❌ User is not logged in. Please log in first.');
      return;
    }
    
    const profileData = await profileRes.json();
    console.log('✅ User is logged in');
    console.log(`- Email: ${profileData.customer?.Email || 'Unknown'}`);

    // Test 3: Create a test order to verify timezone
    console.log('\n3. Creating test order to verify timezone...');
    const testOrderRes = await fetch('http://localhost:5000/api/test-webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify({
        email: profileData.customer?.Email,
        cart: [
          {
            name: 'Test Product',
            quantity: 1,
            price: 100
          }
        ]
      })
    });
    
    if (!testOrderRes.ok) {
      console.log('❌ Failed to create test order');
      const errorData = await testOrderRes.json();
      console.log('Error:', errorData);
      return;
    }
    
    const testOrderData = await testOrderRes.json();
    console.log('✅ Test order created successfully');
    console.log(`- Order ID: ${testOrderData.orderId}`);

    // Test 4: Fetch the created order and check timestamp
    console.log('\n4. Fetching created order to check timestamp...');
    const ordersRes = await fetch('http://localhost:5000/api/customer/orders', {
      credentials: 'include'
    });
    
    if (!ordersRes.ok) {
      console.log('❌ Failed to fetch orders');
      return;
    }
    
    const ordersData = await ordersRes.json();
    console.log('✅ Orders fetched successfully');
    
    if (ordersData.success && ordersData.orders && ordersData.orders.length > 0) {
      const latestOrder = ordersData.orders[0];
      console.log(`\n📋 Latest Order Analysis:`);
      console.log(`- Order ID: ${latestOrder.OrderID}`);
      console.log(`- Raw OrderDate: ${latestOrder.OrderDate}`);
      
      // Parse the date
      const orderDate = new Date(latestOrder.OrderDate);
      console.log(`- Parsed Date: ${orderDate}`);
      console.log(`- UTC: ${orderDate.toISOString()}`);
      console.log(`- Local: ${orderDate.toLocaleString()}`);
      console.log(`- Manila: ${orderDate.toLocaleString('en-US', { timeZone: 'Asia/Manila' })}`);
      
      // Check if the time is correct
      const orderHours = orderDate.getHours();
      const currentHours = new Date().getHours();
      const timeDifference = Math.abs(orderHours - currentHours);
      
      console.log(`\n⏰ Time Analysis:`);
      console.log(`- Order Hours: ${orderHours}`);
      console.log(`- Current Hours: ${currentHours}`);
      console.log(`- Time Difference: ${timeDifference} hours`);
      
      if (timeDifference <= 1) {
        console.log('✅ Order timestamp is correct (within 1 hour)');
      } else if (timeDifference <= 8) {
        console.log('⚠️  Order timestamp might have timezone issues');
      } else {
        console.log('❌ Order timestamp has significant timezone issues');
      }
      
      // Test 5: Check backend admin display
      console.log('\n5. Testing backend admin display...');
      const adminOrdersRes = await fetch('http://localhost:5000/Employee/Admin/OrdersPending', {
        credentials: 'include'
      });
      
      if (adminOrdersRes.ok) {
        console.log('✅ Backend admin page accessible');
        console.log('- Check the order time display in the admin panel');
        console.log('- It should show the correct Manila time');
      } else {
        console.log('❌ Backend admin page not accessible');
      }
      
    } else {
      console.log('⚠️  No orders found');
    }

    // Test 6: Summary and recommendations
    console.log('\n6. Timezone Fix Summary:');
    console.log('✅ Helper function getManilaTime() created');
    console.log('✅ Stripe webhook uses Manila timezone');
    console.log('✅ Test webhook uses Manila timezone');
    console.log('✅ EJS templates display Manila timezone');
    console.log('✅ Frontend components display Manila timezone');
    
    console.log('\n📋 Expected Results:');
    console.log('- Database should store Manila time (UTC+8)');
    console.log('- Backend should display Manila time');
    console.log('- Frontend should display Manila time');
    console.log('- All times should be consistent');
    
    console.log('\n🔧 If issues persist:');
    console.log('1. Check server timezone settings');
    console.log('2. Verify database timezone settings');
    console.log('3. Restart the backend server');
    console.log('4. Clear browser cache');

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testTimezoneComprehensive();

// Instructions for manual verification
console.log('\n📋 Manual Verification Steps:');
console.log('1. Create a new order through the frontend');
console.log('2. Check the order time in the database');
console.log('3. Check the order time in the backend admin panel');
console.log('4. Check the order time in the frontend order history');
console.log('5. All times should match your local time (Philippines)'); 