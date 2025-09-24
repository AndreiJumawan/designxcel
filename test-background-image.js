// Test script to verify background image functionality
console.log('🧪 Testing Background Image Functionality...');

// Function to test background image application
async function testBackgroundImage() {
    try {
        console.log('1. Fetching theme settings...');
        const response = await fetch('http://localhost:5000/api/theme/active');
        const data = await response.json();
        console.log('✅ Theme data:', data);
        
        if (data.backgroundImage) {
            console.log('2. Background image found:', data.backgroundImage);
            
            const fullImageUrl = data.backgroundImage.startsWith('http') 
                ? data.backgroundImage 
                : `http://localhost:5000${data.backgroundImage}`;
            
            console.log('3. Full image URL:', fullImageUrl);
            
            // Test if image is accessible
            const imageResponse = await fetch(fullImageUrl);
            if (imageResponse.ok) {
                console.log('✅ Image is accessible');
            } else {
                console.log('❌ Image is not accessible:', imageResponse.status);
            }
            
            // Check current body styles
            console.log('4. Current body background styles:');
            console.log('   - backgroundImage:', document.body.style.backgroundImage);
            console.log('   - backgroundColor:', document.body.style.backgroundColor);
            console.log('   - backgroundSize:', document.body.style.backgroundSize);
            
            // Check html styles
            console.log('5. Current html background styles:');
            console.log('   - backgroundImage:', document.documentElement.style.backgroundImage);
            console.log('   - backgroundColor:', document.documentElement.style.backgroundColor);
            
            // Apply background image manually for testing
            console.log('6. Applying background image manually...');
            document.body.style.backgroundImage = `url('${fullImageUrl}')`;
            document.body.style.backgroundSize = 'cover';
            document.body.style.backgroundPosition = 'center';
            document.body.style.backgroundRepeat = 'no-repeat';
            document.body.style.backgroundAttachment = 'fixed';
            document.body.style.backgroundColor = 'transparent';
            
            document.documentElement.style.backgroundImage = `url('${fullImageUrl}')`;
            document.documentElement.style.backgroundSize = 'cover';
            document.documentElement.style.backgroundPosition = 'center';
            document.documentElement.style.backgroundRepeat = 'no-repeat';
            document.documentElement.style.backgroundAttachment = 'fixed';
            document.documentElement.style.backgroundColor = 'transparent';
            
            console.log('✅ Background image applied manually');
            
        } else {
            console.log('ℹ️ No background image set');
        }
        
    } catch (error) {
        console.error('❌ Error testing background image:', error);
    }
}

// Run the test when the page loads
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', testBackgroundImage);
} else {
    testBackgroundImage();
}

// Also expose the function globally for manual testing
window.testBackgroundImage = testBackgroundImage; 