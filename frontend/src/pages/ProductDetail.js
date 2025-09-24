import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getProductById, getProductVariations, checkout } from '../services/products';
import { useCart } from '../contexts/CartContext';
import { useCurrency } from '../contexts/CurrencyContext';
import CheckoutModal from '../components/cart/CheckoutModal';
import Advanced3DConfigurator from '../components/3d/3DConfigurator';
import ProductReviews from '../components/product/ProductReviews';

const ProductDetail = () => {
    const { id } = useParams();
    const { addToCart } = useCart();
    const { formatPrice } = useCurrency();
    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedImage, setSelectedImage] = useState(0);
    const [show3DConfigurator, setShow3DConfigurator] = useState(false);
    const [showCheckoutModal, setShowCheckoutModal] = useState(false);
    const [customization, setCustomization] = useState({
        color: '#6B7280',
        material: 'wood',
        dimensions: { width: 120, height: 75, depth: 60 }
    });
    const [quantity, setQuantity] = useState(1);
    const [variations, setVariations] = useState([]);
    const [selectedVariation, setSelectedVariation] = useState(null);
    const [variationsLoading, setVariationsLoading] = useState(false);
    const [useOriginalProduct, setUseOriginalProduct] = useState(true);

    useEffect(() => {
        loadProduct();
    }, [id]);

    useEffect(() => {
        if (product) {
            loadVariations();
        }
    }, [product]);

    const loadProduct = async () => {
        try {
            const response = await getProductById(id);
            setProduct(response.product);
        } catch (error) {
            console.error('Error loading product:', error);
            setError('Failed to load product details');
        } finally {
            setLoading(false);
        }
    };

    const loadVariations = async () => {
        if (!product) return;
        
        setVariationsLoading(true);
        try {
            const response = await getProductVariations(product.id);
            setVariations(response.variations);
            
            // Don't auto-select variations - keep original product as default
            // User can manually select a variation if they want
        } catch (error) {
            console.error('Error loading variations:', error);
        } finally {
            setVariationsLoading(false);
        }
    };

    // Check if product supports advanced 3D configuration
    const supportsAdvanced3D = (product) => {
        if (!product) return false;
        const productType = product.name.toLowerCase();
        return productType.includes('table') ||
               productType.includes('desk') ||
               productType.includes('chair') ||
               productType.includes('cabinet') ||
               productType.includes('storage') ||
               productType.includes('workstation') ||
               productType.includes('shelf');
    };

    // Handle adding to cart with customization
    const handleAddToCart = async () => {
        if (!product) return;

        try {
            const cartItem = {
                ...product,
                selectedVariation: useOriginalProduct ? null : selectedVariation,
                customization: customization,
                useOriginalProduct: useOriginalProduct
            };
            addToCart(cartItem, quantity);
            // Immediately perform a simple checkout to reserve/deduct stock for this demo
            try {
                const payload = {
                    productId: product.id,
                    quantity: quantity,
                    variationId: !useOriginalProduct && selectedVariation ? selectedVariation.id : undefined
                };
                const result = await checkout(payload);
                console.log('Checkout result:', result);
            } catch (checkoutErr) {
                console.error('Checkout API error:', checkoutErr.message);
                alert(checkoutErr.message || 'Checkout failed');
                return;
            }

            setShowCheckoutModal(true);
        } catch (error) {
            console.error('Error adding to cart:', error);
            alert('Failed to add item to cart. Please try again.');
        }
    };

    if (loading) {
        return (
            <div className="product-detail-page">
                <div className="container">
                    <div className="loading">Loading product details...</div>
                </div>
            </div>
        );
    }

    if (error || !product) {
        return (
            <div className="product-detail-page">
                <div className="container">
                    <div className="error-message">
                        {error || 'Product not found'}
                        <Link to="/products" className="btn btn-primary">
                            Back to Products
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    const {
        name,
        description,
        price,
        hasDiscount,
        discountInfo,
        images,
        categoryName,
        specifications
    } = product;

    const displayPrice = (hasDiscount && discountInfo) ? discountInfo.discountedPrice : price;
    const hasActiveDiscount = hasDiscount && discountInfo;

    // Check if this product supports advanced 3D configuration
    const isConfigurable3D = supportsAdvanced3D(product);

    // If 3D configurator is enabled and it's a configurable product, show the configurator
    if (show3DConfigurator && isConfigurable3D) {
        return <Advanced3DConfigurator product={product} onBack={() => setShow3DConfigurator(false)} />;
    }

    return (
        <div className="product-detail-page">
            <div className="container">
                <div className="breadcrumb">
                    <Link to="/">Home</Link> /
                    <Link to="/products">Products</Link> /
                    <span>{name}</span>
                </div>

                <div className="product-detail">
                    <div className="product-media">
                        {/* Main Media Display */}
                        <div className="main-media">
                            <div className="main-image">
                                <img
                                    src={images && images[selectedImage] ? images[selectedImage] : 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=600'}
                                    alt={name}
                                    onError={(e) => {
                                        e.target.src = 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=600';
                                    }}
                                />
                                {isConfigurable3D && (
                                    <div className="image-overlay">
                                        <button
                                            className="configurator-btn"
                                            onClick={() => setShow3DConfigurator(true)}
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M12 2L2 7L12 12L22 7L12 2Z" fill="currentColor"/>
                                                <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                                <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                            </svg>
                                            3D Configurator
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Thumbnails */}
                        <div className="media-thumbnails">
                            {images && images.length > 1 && (
                                <div className="image-thumbnails">
                                    {images.map((image, index) => (
                                        <img
                                            key={index}
                                            src={image}
                                            alt={`${name} ${index + 1}`}
                                            className={selectedImage === index ? 'active' : ''}
                                            onClick={() => setSelectedImage(index)}
                                            onError={(e) => {
                                                e.target.src = 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=150';
                                            }}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="product-info">
                        <div className="product-category">{categoryName}</div>
                        <h1>{name}</h1>

                        <div className="product-pricing">
                            <span className="current-price">{formatPrice(displayPrice)}</span>
                            {hasActiveDiscount && (
                                <>
                                    <span className="original-price">{formatPrice(price)}</span>
                                    <span className="discount-badge">
                                        {discountInfo.discountType === 'percentage' 
                                            ? `-${discountInfo.discountValue}%` 
                                            : `-${formatPrice(discountInfo.discountAmount)}`
                                        }
                                    </span>
                                </>
                            )}
                        </div>

                        <div className="product-description">
                            <p>{description}</p>
                        </div>

                        {specifications && Object.keys(specifications).length > 0 && (
                            <div className="product-specifications">
                                <h3>Specifications</h3>
                                <ul>
                                    {Object.entries(specifications).map(([key, value]) => (
                                        <li key={key}>
                                            <strong>{key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}:</strong> {value}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {/* Product Variations */}
                        <div className="product-variations">
                            <h3>Product Options</h3>
                            {variationsLoading ? (
                                <div className="variations-loading">Loading variations...</div>
                            ) : (
                                <div className="variations-grid">
                                    {/* Original Product Option - Always Available */}
                                    <div
                                        className={`variation-card original-product ${useOriginalProduct ? 'selected' : ''}`}
                                        onClick={() => {
                                            setUseOriginalProduct(true);
                                            setSelectedVariation(null);
                                        }}
                                    >
                                        <div className="variation-image">
                                            <img
                                                src={images && images[0] ? images[0] : 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=150'}
                                                alt={name}
                                                onError={(e) => {
                                                    e.target.src = 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=150';
                                                }}
                                            />
                                        </div>
                                        <div className="variation-info">
                                            <h4>Original Product</h4>
                                            <div className="variation-color">
                                                <span className="color-label">Standard:</span>
                                                <span className="color-value">Default</span>
                                            </div>
                                            <div className="variation-quantity">
                                                <span className="quantity-label">Available:</span>
                                                <span className="quantity-value in-stock">
                                                    {product.stockQuantity || 'In Stock'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Variation Options - Only show if variations exist */}
                                    {variations.length > 0 && variations.map((variation) => (
                                        <div
                                            key={variation.id}
                                            className={`variation-card ${!useOriginalProduct && selectedVariation?.id === variation.id ? 'selected' : ''}`}
                                            onClick={() => {
                                                setUseOriginalProduct(false);
                                                setSelectedVariation(variation);
                                            }}
                                        >
                                            {variation.imageUrl && (
                                                <div className="variation-image">
                                                    <img
                                                        src={variation.imageUrl}
                                                        alt={variation.name}
                                                        onError={(e) => {
                                                            e.target.src = 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=150';
                                                        }}
                                                    />
                                                </div>
                                            )}
                                            <div className="variation-info">
                                                <h4>{variation.name}</h4>
                                                {variation.color && (
                                                    <div className="variation-color">
                                                        <span className="color-label">Color:</span>
                                                        <span className="color-value">{variation.color}</span>
                                                    </div>
                                                )}
                                                <div className="variation-quantity">
                                                    <span className="quantity-label">Available:</span>
                                                    <span className={`quantity-value ${variation.quantity > 0 ? 'in-stock' : 'out-of-stock'}`}>
                                                        {variation.quantity > 0 ? variation.quantity : 'Out of Stock'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    {/* Show message if no variations available */}
                                    {variations.length === 0 && (
                                        <div className="no-variations-message">
                                            <p>Only the original product is available for this item.</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Basic Customization Options */}
                        <div className="product-customization">
                            <h3>Product Options</h3>

                            <div className="customization-options">
                                <div className="option-group">
                                    <label>Quantity</label>
                                    <div className="quantity-control">
                                        <button
                                            onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                            className="quantity-btn"
                                        >
                                            -
                                        </button>
                                        <span className="quantity-value">{quantity}</span>
                                        <button
                                            onClick={() => setQuantity(quantity + 1)}
                                            className="quantity-btn"
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>

                                {isConfigurable3D && (
                                    <div className="option-group">
                                        <label>Advanced Customization</label>
                                        <p className="customization-note">
                                            Use the 3D Configurator to customize colors, materials, dimensions, and more advanced options.
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="product-actions">
                            <button
                                className="btn btn-primary btn-large"
                                onClick={handleAddToCart}
                                disabled={!useOriginalProduct && selectedVariation && selectedVariation.quantity === 0}
                            >
                                {!useOriginalProduct && selectedVariation && selectedVariation.quantity === 0 
                                    ? 'Out of Stock' 
                                    : `Add to Cart - ${formatPrice(displayPrice * quantity)}`
                                }
                            </button>
                            {(!useOriginalProduct && selectedVariation) && (
                                <div className="selected-variation-info">
                                    <p><strong>Selected:</strong> {selectedVariation.name}</p>
                                    {selectedVariation.color && (
                                        <p><strong>Color:</strong> {selectedVariation.color}</p>
                                    )}
                                </div>
                            )}
                            {useOriginalProduct && (
                                <div className="selected-variation-info">
                                    <p><strong>Selected:</strong> Original Product</p>
                                    <p><strong>Type:</strong> Standard</p>
                                </div>
                            )}
                            {isConfigurable3D && (
                                <button
                                    className="btn btn-3d-configurator btn-large"
                                    onClick={() => setShow3DConfigurator(true)}
                                >
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M12 2L2 7L12 12L22 7L12 2Z" fill="currentColor"/>
                                        <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                    3D Configurator
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Product Reviews Section */}
                <ProductReviews productId={id} />

                {/* Related Products Section */}
                <div className="related-products">
                    <h2>Related Products</h2>
                    <div className="related-products-grid">
                        {/* Placeholder for related products */}
                        <div className="related-product-card">
                            <div className="related-product-image">
                                <img src="https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=300" alt="Related Product" />
                            </div>
                            <div className="related-product-info">
                                <h4>Hotel Bed</h4>
                                <p>$2,299</p>
                            </div>
                        </div>
                        <div className="related-product-card">
                            <div className="related-product-image">
                                <img src="https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=300" alt="Related Product" />
                            </div>
                            <div className="related-product-info">
                                <h4>Conference Table</h4>
                                <p>$2,499</p>
                            </div>
                        </div>
                        <div className="related-product-card">
                            <div className="related-product-image">
                                <img src="https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=300" alt="Related Product" />
                            </div>
                            <div className="related-product-info">
                                <h4>Reception Desk</h4>
                                <p>$1,899</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Checkout Modal */}
            <CheckoutModal
                isOpen={showCheckoutModal}
                onClose={() => setShowCheckoutModal(false)}
                product={product}
                quantity={quantity}
            />
        </div>
    );
};

export default ProductDetail;
