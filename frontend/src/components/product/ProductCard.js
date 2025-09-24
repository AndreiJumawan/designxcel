import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../contexts/CartContext';
import { useCurrency } from '../../contexts/CurrencyContext';
import QuickViewModal from '../modals/QuickViewModal';

const ProductCard = ({ product }) => {
  const { 
    id, 
    name, 
    price, 
    images, 
    image, 
    description, 
    rating = 0, 
    reviews = 0,
    hasDiscount = false,
    discountInfo = null
  } = product || {
    id: 1,
    name: 'Ergonomic Office Chair',
    price: 299.99,
    image: '/logo192.png',
    description: 'Premium ergonomic office chair with adjustable features.',
    rating: 0,
    reviews: 0
  };

  const { formatPrice } = useCurrency();
  
  // Calculate display price and discount info
  const displayPrice = hasDiscount && discountInfo ? discountInfo.discountedPrice : price;
  const originalPrice = hasDiscount && discountInfo ? price : null;
  const discountAmount = hasDiscount && discountInfo ? discountInfo.discountAmount : null;
  const discountPercentage = hasDiscount && discountInfo && discountInfo.discountType === 'percentage' 
    ? discountInfo.discountValue 
    : null;

  // Derive stock quantity from various possible fields
  const stockQuantity = (product && (
    product.StockQuantity ?? product.stock ?? product.quantity ?? null
  ));

  // Handle images - support both single image and images array
  const getImageUrl = () => {
    // First try to get from images array (from API)
    if (images && images.length > 0) {
      const imageUrl = images[0];
      if (imageUrl.startsWith('/')) {
        return `http://localhost:5000${imageUrl}`;
      }
      return imageUrl;
    }
    
    // Fallback to single image field
    if (image) {
      if (image.startsWith('/')) {
        return `http://localhost:5000${image}`;
      }
      return image;
    }
    
    // Final fallback
    return '/logo192.png';
  };

  const imageUrl = getImageUrl();

  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [quickOpen, setQuickOpen] = useState(false);

  const handleAddToCart = () => {
    addToCart(product, 1);
    navigate('/cart');
  };

  // Simple stock pill style
  const stockPillStyle = {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: 600,
    background: stockQuantity === 0 ? '#DC3545' : (stockQuantity <= 10 ? '#FF9800' : '#E5F7EE'),
    color: stockQuantity === 0 ? '#fff' : (stockQuantity <= 10 ? '#222' : '#0F5132'),
    border: stockQuantity === 0 ? '1px solid #b02a37' : (stockQuantity <= 10 ? '1px solid #ffa726' : '1px solid #A7E3C4')
  };

  return (
    <div className={`product-card-new ${quickOpen ? 'modal-open' : ''}`}>
      <div className="product-image-container">
        <img 
          src={imageUrl} 
          alt={name}
          className="product-image"
        />
        <div className="product-overlay">
          <button className="quick-view-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setQuickOpen(true); }}>Quick View</button>
        </div>
      </div>
      
      <div className="product-info">
        {/* Category Label */}
        <div className="product-category-label">
          {product.categoryName || 'FURNITURE'}
        </div>
        
        {/* Product Name */}
        <div className="product-name">
          {name}
        </div>
        
        {/* Price */}
        <div className="product-price-display">
          {hasDiscount && originalPrice ? (
            <div className="price-with-discount">
              <span className="current-price">{formatPrice(displayPrice)}</span>
              <span className="original-price">{formatPrice(originalPrice)}</span>
              {discountPercentage && (
                <span className="discount-badge">-{discountPercentage}%</span>
              )}
            </div>
          ) : (
            <span className="current-price">{formatPrice(displayPrice)}</span>
          )}
        </div>
        
        {/* Stock Status */}
        {stockQuantity !== null && (
          <div className="product-stock-status">
            <span className={`stock-indicator ${stockQuantity === 0 ? 'out-of-stock' : 'in-stock'}`}>
              {stockQuantity === 0 ? 'Out of Stock' : `In Stock: ${stockQuantity}`}
            </span>
          </div>
        )}
        
        {/* Star Ratings */}
        <div className="product-rating">
          <div className="stars">
            {[...Array(5)].map((_, i) => {
              const starValue = i + 1;
              const isFilled = rating >= starValue;
              const isHalfFilled = rating >= i + 0.5 && rating < i + 1;
              
              return (
                <span 
                  key={i} 
                  className={`star ${isFilled ? 'filled' : isHalfFilled ? 'half-filled' : ''}`}
                  style={{ color: isFilled ? '#fbbf24' : isHalfFilled ? '#fbbf24' : '#d1d5db' }}
                >
                  ★
                </span>
              );
            })}
          </div>
          <span className="rating-text">
            {rating > 0 ? `(${rating.toFixed(1)} stars, ${reviews} reviews)` : `(${reviews} reviews)`}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="product-actions">
          <button 
            className="options-btn"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setQuickOpen(true); }}
          >
            Options
          </button>
          <Link 
            to={`/product/${id}`}
            className="view-details-btn"
          >
            View Details
          </Link>
        </div>
      </div>
      
      <QuickViewModal 
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        product={product}
        formatPrice={formatPrice}
        onAddToCart={(p) => { addToCart(p, 1); setQuickOpen(false); }}
      />
    </div>
  );
};

export default ProductCard; 