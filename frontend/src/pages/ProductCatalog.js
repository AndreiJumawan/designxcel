import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import ProductCard from '../components/product/ProductCard';
import ProductFilter from '../components/product/ProductFilter';
import { getAllProducts, getCategories } from '../services/products';
import '../styles/pages.css';

const ProductCatalog = () => {
    const location = useLocation();
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filters, setFilters] = useState({
        category: '',
        priceRange: '',
        search: '',
        sortBy: 'name',
        featured: false,
        inStock: false,
        customizable: false
    });
    const [filteredProducts, setFilteredProducts] = useState([]);
    const [selectedCategoryName, setSelectedCategoryName] = useState('');

    // Parse URL parameters
    useEffect(() => {
        const searchParams = new URLSearchParams(location.search);
        const categoryParam = searchParams.get('category');
        const searchParam = searchParams.get('search');

        setFilters(prev => ({
            ...prev,
            category: categoryParam || '',
            search: searchParam || ''
        }));

        if (categoryParam) {
            setSelectedCategoryName(categoryParam);
        }
    }, [location.search]);

    useEffect(() => {
        loadData();
    }, []);

    useEffect(() => {
        applyFilters();
    }, [products, filters]);

    const loadData = async () => {
        try {
            const [productsResponse, categoriesResponse] = await Promise.all([
                getAllProducts(),
                getCategories()
            ]);
            const productsData = productsResponse.products || [];
            const categoriesData = categoriesResponse.categories || [];
            setProducts(productsData);
            setCategories([
                { id: '', name: 'All Products', count: productsData.length },
                ...categoriesData
            ]);
        } catch (error) {
            console.error('Error loading data:', error);
        } finally {
            setLoading(false);
        }
    };

    const applyFilters = () => {
        let filtered = [...products];

        // Category filter
        if (filters.category) {
            filtered = filtered.filter(product =>
                product.categoryId?.toString() === filters.category ||
                product.categoryName === filters.category
            );
        }

        // Search filter
        if (filters.search) {
            filtered = filtered.filter(product =>
                product.name.toLowerCase().includes(filters.search.toLowerCase()) ||
                product.description.toLowerCase().includes(filters.search.toLowerCase())
            );
        }

        // Price range filter
        if (filters.priceRange) {
            const [min, max] = filters.priceRange.split('-').map(Number);
            filtered = filtered.filter(product => {
                const price = (product.hasDiscount && product.discountInfo) ? product.discountInfo.discountedPrice : product.price;
                if (max === 999999) {
                    // For "Over " option
                    return price >= min;
                }
                return price >= min && price <= max;
            });
        }

        // Quick filters
        if (filters.featured) {
            filtered = filtered.filter(product => product.featured);
        }

        if (filters.inStock) {
            filtered = filtered.filter(product => product.stock > 0);
        }

        if (filters.customizable) {
            filtered = filtered.filter(product => product.customizable);
        }

        // Sort
        filtered.sort((a, b) => {
            const priceA = (a.hasDiscount && a.discountInfo) ? a.discountInfo.discountedPrice : a.price;
            const priceB = (b.hasDiscount && b.discountInfo) ? b.discountInfo.discountedPrice : b.price;

            switch (filters.sortBy) {
                case 'price-low':
                    return priceA - priceB;
                case 'price-high':
                    return priceB - priceA;
                case 'name':
                default:
                    return a.name.localeCompare(b.name);
            }
        });

        setFilteredProducts(filtered);
    };

    const handleFilterChange = (newFilters) => {
        setFilters({ ...filters, ...newFilters });
    };

    const clearAllFilters = () => {
        setFilters({
            category: '',
            priceRange: '',
            search: '',
            sortBy: 'name',
            featured: false,
            inStock: false,
            customizable: false
        });
    };

    if (loading) {
        return (
            <div className="catalog-page">
                <div className="container">
                    <div className="loading">
                        <div className="spinner"></div>
                        Loading products...
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="catalog-page">
            <div className="container">
                <div className="catalog-header">
                    <div className="breadcrumb">
                        <Link to="/">Home</Link>  <Link to="/products">Products</Link>
                        {selectedCategoryName && (
                            <>  <span>{selectedCategoryName}</span></>
                        )}
                    </div>
                    <h1>
                        {selectedCategoryName ? `${selectedCategoryName} Collection` : 'Product Catalog'}
                    </h1>
                    <p>
                        {selectedCategoryName
                            ? `Explore our premium ${selectedCategoryName} collection`
                            : 'Discover our complete collection of premium office furniture'
                        }
                    </p>
                    {selectedCategoryName && (
                        <div className="category-actions">
                            <Link to="/products" className="clear-filter-btn">
                                View All Products
                            </Link>
                        </div>
                    )}
                </div>

                <div className="catalog-content">
                    <aside className="catalog-sidebar">
                        <ProductFilter
                            categories={categories}
                            filters={filters}
                            onFilterChange={handleFilterChange}
                            onClearFilters={clearAllFilters}
                        />
                    </aside>

                    <main className="catalog-main">
                        <div className="catalog-controls">
                            <div className="results-info">
                                <span>{filteredProducts.length} products found</span>
                            </div>

                            <div className="catalog-actions">
                                <div className="search-box">
                                    <input
                                        type="text"
                                        placeholder="Search products..."
                                        value={filters.search}
                                        onChange={(e) => handleFilterChange({ search: e.target.value })}
                                    />
                                </div>

                                <select
                                    value={filters.sortBy}
                                    onChange={(e) => handleFilterChange({ sortBy: e.target.value })}
                                    className="sort-select"
                                >
                                    <option value="name">Sort by Name</option>
                                    <option value="price-low">Price: Low to High</option>
                                    <option value="price-high">Price: High to Low</option>
                                </select>

                                <div className="view-toggle">
                                    <button className="view-btn active"></button>
                                    <button className="view-btn"></button>
                                </div>
                            </div>
                        </div>

                        <div className="products-grid">
                            {filteredProducts.map(product => (
                                <ProductCard key={product.id} product={product} />
                            ))}
                        </div>

                        {filteredProducts.length === 0 && (
                            <div className="no-products">
                                <h3>No products found</h3>
                                <p>Try adjusting your filters or search terms</p>
                            </div>
                        )}
                    </main>
                </div>
            </div>
        </div>
    );
};

export default ProductCatalog;
