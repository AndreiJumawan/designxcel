// Frontend Header Offer Bar Integration Example
// This shows how to fetch and display the header offer bar on your website

// Function to fetch and display the header offer bar
async function loadHeaderOfferBar() {
    try {
        const response = await fetch('/api/header-offer-bar');
        const data = await response.json();
        
        if (data.isActive) {
            displayHeaderOfferBar(data);
        } else {
            hideHeaderOfferBar();
        }
    } catch (error) {
        console.error('Error loading header offer bar:', error);
        hideHeaderOfferBar();
    }
}

// Function to display the header offer bar
function displayHeaderOfferBar(data) {
    // Create or update the header offer bar element
    let offerBar = document.getElementById('header-offer-bar');
    
    if (!offerBar) {
        offerBar = document.createElement('div');
        offerBar.id = 'header-offer-bar';
        offerBar.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            z-index: 1000;
            padding: 0.75rem 1rem;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 0.875rem;
            font-weight: 500;
        `;
        
        // Insert at the very top of the body
        document.body.insertBefore(offerBar, document.body.firstChild);
        
        // Adjust main content to account for the offer bar
        const mainContent = document.querySelector('main') || document.body;
        mainContent.style.marginTop = '60px'; // Adjust based on your offer bar height
    }
    
    // Set the content and styles
    offerBar.style.backgroundColor = data.backgroundColor;
    offerBar.style.color = data.textColor;
    
    offerBar.innerHTML = `
        <div style="display: flex; align-items: center; gap: 0.5rem;">
            <span style="font-size: 1.2em;">🔥</span>
            <span>${data.offerText}</span>
        </div>
        <button onclick="handleOfferButtonClick()" style="
            background: white; 
            color: #333; 
            border: 1px solid #ddd; 
            padding: 0.5rem 1rem; 
            border-radius: 4px; 
            cursor: pointer;
            font-size: 0.875rem;
            font-weight: 500;
        ">${data.buttonText}</button>
    `;
    
    offerBar.style.display = 'flex';
}

// Function to hide the header offer bar
function hideHeaderOfferBar() {
    const offerBar = document.getElementById('header-offer-bar');
    if (offerBar) {
        offerBar.style.display = 'none';
        
        // Reset main content margin
        const mainContent = document.querySelector('main') || document.body;
        mainContent.style.marginTop = '0';
    }
}

// Function to handle offer button click
function handleOfferButtonClick() {
    // Navigate to products page or specific offer page
    window.location.href = '/products';
    // Or trigger a modal, etc.
}

// Load the header offer bar when the page loads
document.addEventListener('DOMContentLoaded', function() {
    loadHeaderOfferBar();
});

// Optional: Refresh the offer bar periodically (every 5 minutes)
setInterval(loadHeaderOfferBar, 5 * 60 * 1000); 