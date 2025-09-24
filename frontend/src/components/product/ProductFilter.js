import React from "react";

const ProductFilter = ({ categories, filters, onFilterChange, onClearFilters }) => {
  const handleFilterChange = (filterType, value) => {
    onFilterChange({ [filterType]: value });
  };

  const handleCheckboxChange = (filterType, checked) => {
    onFilterChange({ [filterType]: checked });
  };

  return (
    <div className="filter-sidebar">
      <div className="filter-section">
        <h3>Filter Products</h3>
        
        {/* Category Filter */}
        <div className="filter-group">
          <label className="filter-label">Category</label>
          <select
            value={filters.category}
            onChange={(e) => handleFilterChange("category", e.target.value)}
            className="filter-select"
          >
            <option value="">All Categories</option>
            {categories.map(category => (
              <option key={category.id} value={category.id}>
                {category.name} {category.count && `(${category.count})`}
              </option>
            ))}
          </select>
        </div>

        {/* Price Range Filter */}
        <div className="filter-group">
          <label className="filter-label">Price Range</label>
          <select
            value={filters.priceRange}
            onChange={(e) => handleFilterChange("priceRange", e.target.value)}
            className="filter-select"
          >
            <option value="">All Prices</option>
            <option value="0-500">Under 500</option>
            <option value="500-1000">500 - 1000</option>
            <option value="1000-2000">1000 - 2000</option>
            <option value="2000-999999">Over 2000</option>
          </select>
        </div>

        {/* Sort By Filter */}
        <div className="filter-group">
          <label className="filter-label">Sort By</label>
          <select
            value={filters.sortBy}
            onChange={(e) => handleFilterChange("sortBy", e.target.value)}
            className="filter-select"
          >
            <option value="name">Name</option>
            <option value="price-low">Price: Low to High</option>
            <option value="price-high">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Quick Filters */}
      <div className="quick-filters">
        <h3>Quick Filters</h3>
        <div className="filter-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.featured}
              onChange={(e) => handleCheckboxChange("featured", e.target.checked)}
            />
            <span className="checkmark"></span>
            Featured Products
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.inStock}
              onChange={(e) => handleCheckboxChange("inStock", e.target.checked)}
            />
            <span className="checkmark"></span>
            In Stock Only
          </label>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.customizable}
              onChange={(e) => handleCheckboxChange("customizable", e.target.checked)}
            />
            <span className="checkmark"></span>
            3D Customizable
          </label>
        </div>
      </div>

      {/* Price Range Radio Buttons */}
      <div className="price-range-section">
        <h3>Price Range</h3>
        <div className="price-range-options">
          <label className="radio-label">
            <input
              type="radio"
              name="priceRange"
              value=""
              checked={filters.priceRange === ""}
              onChange={(e) => handleFilterChange("priceRange", e.target.value)}
            />
            <span className="radio-custom"></span>
            All Prices
          </label>
          <label className="radio-label">
            <input
              type="radio"
              name="priceRange"
              value="0-500"
              checked={filters.priceRange === "0-500"}
              onChange={(e) => handleFilterChange("priceRange", e.target.value)}
            />
            <span className="radio-custom"></span>
            Under 500
          </label>
          <label className="radio-label">
            <input
              type="radio"
              name="priceRange"
              value="500-1000"
              checked={filters.priceRange === "500-1000"}
              onChange={(e) => handleFilterChange("priceRange", e.target.value)}
            />
            <span className="radio-custom"></span>
            500 - 1000
          </label>
          <label className="radio-label">
            <input
              type="radio"
              name="priceRange"
              value="1000-2000"
              checked={filters.priceRange === "1000-2000"}
              onChange={(e) => handleFilterChange("priceRange", e.target.value)}
            />
            <span className="radio-custom"></span>
            1000 - 2000
          </label>
          <label className="radio-label">
            <input
              type="radio"
              name="priceRange"
              value="2000-999999"
              checked={filters.priceRange === "2000-999999"}
              onChange={(e) => handleFilterChange("priceRange", e.target.value)}
            />
            <span className="radio-custom"></span>
            Over 2000
          </label>
        </div>
      </div>

      {/* Clear All Filters */}
      <div className="filter-actions-section">
        <button
          className="btn btn-secondary clear-all-btn"
          onClick={onClearFilters}
        >
          Clear All Filters
        </button>
      </div>

      {/* 3D Configurator Promo */}
      <div className="configurator-promo">
        <div className="promo-content">
          <h3>3D Configurator</h3>
          <p>Customize furniture with our innovative 3D tool and see your design come to life</p>
          <button className="promo-btn">Learn More</button>
        </div>
      </div>
    </div>
  );
};

export default ProductFilter;
