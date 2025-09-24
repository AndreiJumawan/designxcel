import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../contexts/CartContext';
import { useCurrency } from '../contexts/CurrencyContext';
import CartItem from '../components/cart/CartItem';
import ConfirmationModal from '../components/modals/ConfirmationModal';
import '../styles/cart-discounts.css';

const Cart = () => {
    const navigate = useNavigate();
    const { items, updateQuantity, removeFromCart, clearCart, getCartTotal } = useCart();
    const { formatPrice } = useCurrency();
    const [showClearConfirmation, setShowClearConfirmation] = useState(false);
    const [showRemoveModal, setShowRemoveModal] = useState(false);
    const [itemToRemove, setItemToRemove] = useState(null);

    // Track checked state for each cart item
    const [checkedItems, setCheckedItems] = useState(() =>
      Object.fromEntries(items.map(item => [item.id, true]))
    );

    // Update checked state if items change (e.g., add/remove)
    React.useEffect(() => {
      setCheckedItems(prev => {
        const newChecked = { ...prev };
        items.forEach(item => {
          if (!(item.id in newChecked)) newChecked[item.id] = true;
        });
        // Remove unchecked items that no longer exist
        Object.keys(newChecked).forEach(id => {
          if (!items.find(item => item.id === id)) delete newChecked[id];
        });
        return newChecked;
      });
    }, [items]);

    const handleCheck = (id, checked) => {
      setCheckedItems(prev => ({ ...prev, [id]: checked }));
    };

    const handleQuantityChange = (itemId, newQuantity) => {
        if (newQuantity <= 0) {
            setItemToRemove(itemId);
            setShowRemoveModal(true);
        } else {
            updateQuantity(itemId, newQuantity);
        }
    };

    const handleRemoveItem = () => {
        if (itemToRemove) {
            removeFromCart(itemToRemove);
            setItemToRemove(null);
        }
        setShowRemoveModal(false);
    };

    const handleClearCart = () => {
        clearCart();
        setShowClearConfirmation(false);
    };

    // Calculate values for only checked items
    const checkedCartItems = items.filter(item => checkedItems[item.id]);
    const subtotal = checkedCartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const tax = subtotal * 0.08;
    const shipping = subtotal > 1000 ? 0 : 50;
    const total = subtotal + tax + shipping;

    // Handler for checkout button
    const handleProceedToCheckout = () => {
      const checked = items.filter(item => checkedItems[item.id]);
      navigate('/checkout', { state: { items: checked } });
    };

    if (items.length === 0) {
        return (
            <div className="cart-page">
                <div className="container">
                    <div className="cart-empty-page">
                        <div className="empty-cart-content">
                            <div className="empty-cart-icon">
                                🛒
                            </div>
                            <h1>Your Cart is Empty</h1>
                            <p>Looks like you haven't added any items to your cart yet.</p>
                            <div className="empty-cart-actions">
                                <Link to="/products" className="btn btn-primary btn-large">
                                    Continue Shopping
                                </Link>
                                <Link to="/" className="btn btn-secondary">
                                    Back to Home
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="cart-page">
            <div className="container">
                {/* Breadcrumb Navigation */}
                <nav className="cart-breadcrumb" aria-label="Breadcrumb">
                    <ol className="breadcrumb-list">
                        <li className="breadcrumb-item">
                            <Link to="/" className="breadcrumb-link">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M3 9L12 2L21 9V20C21 20.5304 20.7893 21.0391 20.4142 21.4142C20.0391 21.7893 19.5304 22 19 22H5C4.46957 22 3.96086 21.7893 3.58579 21.4142C3.21071 21.0391 3 20.5304 3 20V9Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    <path d="M9 22V12H15V22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                </svg>
                                Home
                            </Link>
                        </li>
                        <li className="breadcrumb-separator" aria-hidden="true">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M9 18L15 12L9 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                        </li>
                        <li className="breadcrumb-item breadcrumb-current" aria-current="page">
                            Shopping Cart
                        </li>
                    </ol>
                </nav>

                {/* Page Header */}
                <header className="cart-page-header">
                    <div className="cart-header-content">
                        <h1 className="cart-title">Shopping Cart</h1>
                        <p className="cart-subtitle">
                            {items.length} {items.length === 1 ? 'item' : 'items'} in your cart
                        </p>
                    </div>
                </header>

                <div className="cart-layout">
                    <div className="cart-main">
                        <div className="cart-items-header">
                            <h2>Items in Your Cart</h2>
                            <button
                                className="clear-cart-btn"
                                onClick={() => setShowClearConfirmation(true)}
                            >
                                Clear All
                            </button>
                        </div>

                        <div className="cart-items-list">
                            {items.map(item => (
                                <div key={item.id} className="cart-item-wrapper">
                                    <CartItem 
                                      item={item} 
                                      checked={checkedItems[item.id] ?? true}
                                      onCheck={handleCheck}
                                      onUpdateQuantity={handleQuantityChange}
                                      onRemove={(itemId) => {
                                          setItemToRemove(itemId);
                                          setShowRemoveModal(true);
                                      }}
                                    />
                                </div>
                            ))}
                        </div>

                        <div className="cart-actions-bottom">
                            <Link to="/products" className="btn btn-secondary">
                                ← Continue Shopping
                            </Link>
                        </div>
                    </div>

                    <div className="cart-sidebar-summary">
                        <div className="cart-summary-card">
                            <h3>Order Summary</h3>
                            
                            <div className="summary-details">
                                <div className="summary-row">
                                    <span>Subtotal ({checkedCartItems.length} items):</span>
                                    <span>{formatPrice(subtotal)}</span>
                                </div>
                                
                                <div className="summary-row">
                                    <span>Tax (8%):</span>
                                    <span>{formatPrice(tax)}</span>
                                </div>
                                
                                <div className="summary-row">
                                    <span>Shipping:</span>
                                    <span>
                                        {shipping === 0 ? (
                                            <span className="free-shipping">FREE</span>
                                        ) : (
                                            formatPrice(shipping)
                                        )}
                                    </span>
                                </div>

                                {shipping === 0 && (
                                    <div className="shipping-notice">
                                        🎉 You qualify for free shipping!
                                    </div>
                                )}

                                {subtotal < 1000 && (
                                    <div className="shipping-notice">
                                        💡 Add {formatPrice(1000 - subtotal)} more for free shipping
                                    </div>
                                )}
                                
                                <hr />
                                
                                <div className="summary-row total">
                                    <span>Total:</span>
                                    <span>{formatPrice(total)}</span>
                                </div>
                            </div>

                            <div className="checkout-actions">
                                <button
                                    className="btn btn-primary btn-full btn-large"
                                    onClick={handleProceedToCheckout}
                                    disabled={items.filter(item => checkedItems[item.id]).length === 0}
                                >
                                    Proceed to Checkout
                                </button>

                                <div className="payment-methods">
                                    <p>We accept:</p>
                                    <div className="payment-icons">
                                        <span>💳</span>
                                        <span>🏦</span>
                                        <span>📱</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Recommended Products */}
                        <div className="recommended-products">
                            <h4>You might also like</h4>
                            <div className="recommended-item">
                                {(() => {
                                  // Find the first checked item with a product image
                                  const firstChecked = items.find(item => checkedItems[item.id] && item.product && item.product.image);
                                  let imageUrl = 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=100';
                                  let name = 'Executive Desk Lamp';
                                  let price = '149.99';
                                  if (firstChecked) {
                                    const img = firstChecked.product.image;
                                    imageUrl = img
                                      ? (img.startsWith('/')
                                          ? `http://localhost:5000${img}`
                                          : img)
                                      : '/placeholder.png';
                                    name = firstChecked.product.name;
                                    price = firstChecked.product.price;
                                  }
                                  return (
                                    <>
                                      <img 
                                        src={imageUrl} 
                                        alt={name}
                                />
                                <div className="recommended-info">
                                        <p>{name}</p>
                                        <span>${price}</span>
                                </div>
                                    </>
                                  );
                                })()}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Clear Cart Confirmation Modal */}
            <ConfirmationModal
                isOpen={showClearConfirmation}
                onClose={() => setShowClearConfirmation(false)}
                onConfirm={handleClearCart}
                title="Clear Shopping Cart"
                message="Are you sure you want to remove all items from your cart? This action cannot be undone."
                confirmText="Clear Cart"
                cancelText="Keep Items"
                type="warning"
            />

            {/* Remove Item Confirmation Modal */}
            <ConfirmationModal
                isOpen={showRemoveModal}
                onClose={() => setShowRemoveModal(false)}
                onConfirm={handleRemoveItem}
                title="Remove Item"
                message={`Are you sure you want to remove this item from your cart?`}
                confirmText="Remove"
                cancelText="Cancel"
                type="warning"
            />
        </div>
    );
};

export default Cart;
