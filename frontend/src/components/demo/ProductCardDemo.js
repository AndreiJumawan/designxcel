import React from 'react';

const ProductCardDemo = () => {
  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h3 className="text-lg font-semibold mb-4">Product Demo</h3>
      
      <div className="bg-gray-100 rounded-lg h-48 flex items-center justify-center mb-4">
        <div className="text-center">
          <div className="text-4xl mb-2">🪑</div>
          <p className="text-gray-600">Product Demo</p>
          <p className="text-sm text-gray-500">Interactive demo coming soon</p>
        </div>
      </div>
      
      <div className="space-y-3">
        <div className="flex justify-between">
          <span className="text-gray-600">Price:</span>
          <span className="font-semibold">$299.99</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">Rating:</span>
          <span className="text-yellow-500">★★★★☆</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">Availability:</span>
          <span className="text-green-600">In Stock</span>
        </div>
      </div>
    </div>
  );
};

export default ProductCardDemo; 