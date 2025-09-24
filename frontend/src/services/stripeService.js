import { loadStripe } from '@stripe/stripe-js';

// Initialize Stripe with your publishable key
const stripePromise = loadStripe(process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY);

export const stripeService = {
    // Create a checkout session and redirect to Stripe Checkout
    // Added delivery information so backend can save delivery vs pickup and pickup date
    async createCheckoutSession(items, email, paymentMethod = 'E-Wallet', options = {}) {
        try {
            console.log('Creating Stripe checkout session with items:', items);
            
            const response = await fetch('http://localhost:5000/api/create-checkout-session', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ 
                    items: items,
                    email: email,
                    paymentMethod: paymentMethod,
                    deliveryType: options.deliveryType || 'pickup',
                    pickupDate: options.pickupDate || null,
                    shippingCost: typeof options.shippingCost === 'number' ? options.shippingCost : 0
                }),
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.sessionId) {
                console.log('Stripe checkout session created successfully! SessionID:', result.sessionId);
                
                // Load Stripe and redirect to checkout
                const stripe = await stripePromise;
                
                if (!stripe) {
                    throw new Error('Failed to load Stripe');
                }
                
                // Redirect to Stripe Checkout
                const { error } = await stripe.redirectToCheckout({
                    sessionId: result.sessionId,
                });
                
                if (error) {
                    console.error('Stripe redirect error:', error);
                    throw new Error(error.message);
                }
            } else {
                throw new Error(result.error || 'Failed to create checkout session');
            }
        } catch (error) {
            console.error('Stripe checkout error:', error);
            throw error;
        }
    }
};

export default stripeService;
