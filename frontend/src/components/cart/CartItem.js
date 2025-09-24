import React from 'react';
import { useCurrency } from '../../contexts/CurrencyContext';

const CartItem = ({ item, onUpdateQuantity, onRemove, checked = true, onCheck = () => {} }) => {
  const { id, product, quantity, price: itemPrice } = item;
  const { name, price: originalPrice, images, hasDiscount, discountInfo, useOriginalProduct, selectedVariation } = product || {};
  const { formatPrice } = useCurrency();
  
  // Use discounted price if available, otherwise use original price
  const displayPrice = itemPrice || originalPrice;

  // Use backend image if available
  const getImageUrl = () => {
    // Prefer variation image if a variation is selected
    if (!useOriginalProduct && selectedVariation && selectedVariation.imageUrl) {
      return selectedVariation.imageUrl.startsWith('http')
        ? selectedVariation.imageUrl
        : `http://localhost:5000${selectedVariation.imageUrl}`;
    }
    if (images && images.length > 0) {
      const image = images[0]; // Use first image
      if (image.startsWith('/')) {
        return `http://localhost:5000${image}`;
      } else if (image.startsWith('http')) {
        return image;
      } else {
        return `http://localhost:5000${image}`;
      }
    }
    return '/logo192.png';
  };

  const imageUrl = getImageUrl();

  return (
    <div className="cart-item">
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onCheck(id, e.target.checked)}
        className="cart-item-checkbox"
      />
      <div className="cart-item-image">
        <img 
          src={imageUrl} 
          alt={name}
        />
      </div>
      <div className="cart-item-details">
        <div className="cart-item-info">
          <h3 className="cart-item-name">{name}</h3>
          {/* Variant details */}
          <div className="cart-item-variant">
            {useOriginalProduct || !selectedVariation ? (
              <span className="variant-pill">Standard</span>
            ) : (
              <span className="variant-pill">
                Variant: {selectedVariation.name}
                {selectedVariation.color ? ` · ${selectedVariation.color}` : ''}
              </span>
            )}
          </div>
          <div className="cart-item-price">
            {hasDiscount && discountInfo ? (
              <div className="discounted-price-display">
                <span className="discounted-price">{formatPrice(discountInfo.discountedPrice)}</span>
                <span className="original-price-crossed">{formatPrice(originalPrice)}</span>
                <span className="discount-badge">
                  {discountInfo.discountType === 'percentage' 
                    ? `-${discountInfo.discountValue}%` 
                    : `-${formatPrice(discountInfo.discountAmount)}`
                  }
                </span>
              </div>
            ) : (
              <span className="regular-price">{formatPrice(displayPrice)}</span>
            )}
          </div>
        </div>
        <div className="cart-item-controls">
          <div className="quantity-controls">
            <button 
              className="quantity-btn"
              onClick={() => onUpdateQuantity(id, quantity - 1)}
              disabled={quantity <= 1}
            >
              -
            </button>
            <span className="quantity-display">{quantity}</span>
            <button 
              className="quantity-btn"
              onClick={() => onUpdateQuantity(id, quantity + 1)}
            >
              +
            </button>
          </div>
          <div className="cart-item-actions">
            <div className="cart-item-total">{formatPrice(displayPrice * quantity)}</div>
            <button 
              className="remove-btn"
              onClick={() => onRemove(id)}
              title="Remove item"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M3 6H5H21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M8 6V4C8 3.46957 8.21071 2.96086 8.58579 2.58579C8.96086 2.21071 9.46957 2 10 2H14C14.5304 2 15.0391 2.21071 15.4142 2.58579C15.7893 2.96086 16 3.46957 16 4V6M19 6V20C19 20.5304 18.7893 21.0391 18.4142 21.4142C18.0391 21.7893 17.5304 22 17 22H7C6.46957 22 5.96086 21.7893 5.58579 21.4142C5.21071 21.0391 5 20.5304 5 20V6H19Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CartItem; 