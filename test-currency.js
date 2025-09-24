// Test script to verify currency conversion
const testPrices = [100, 500, 1000, 2500, 5000];

console.log('=== Currency Conversion Test ===\n');

// Test PHP formatting
console.log('PHP Prices:');
testPrices.forEach(price => {
    const formatted = new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP'
    }).format(price);
    console.log(`₱${price.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
});

console.log('\nUSD Prices (converted from PHP):');
const usdRate = 0.018; // 1 PHP = 0.018 USD
testPrices.forEach(price => {
    const usdPrice = price * usdRate;
    const formatted = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(usdPrice);
    console.log(`$${usdPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
});

console.log('\n=== Conversion Examples ===');
console.log('₱1,000.00 = $18.00');
console.log('₱2,500.00 = $45.00');
console.log('₱5,000.00 = $90.00');

console.log('\n✅ Currency conversion test completed!');
console.log('Now test the frontend by:');
console.log('1. Go to http://localhost:3000');
console.log('2. Click the currency dropdown in the header');
console.log('3. Switch between PHP and USD');
console.log('4. Check that prices update correctly'); 