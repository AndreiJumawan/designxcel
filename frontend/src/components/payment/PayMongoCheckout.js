import React from 'react';

const PayMongoCheckout = ({ amount, onSuccess, onError }) => {
  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h3 className="text-lg font-semibold mb-4">Payment Checkout</h3>
      
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Card Number
          </label>
          <input 
            type="text" 
            placeholder="1234 5678 9012 3456"
            className="w-full border border-gray-300 rounded-md px-3 py-2"
          />
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Expiry Date
            </label>
            <input 
              type="text" 
              placeholder="MM/YY"
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              CVV
            </label>
            <input 
              type="text" 
              placeholder="123"
              className="w-full border border-gray-300 rounded-md px-3 py-2"
            />
          </div>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Cardholder Name
          </label>
          <input 
            type="text" 
            placeholder="John Doe"
            className="w-full border border-gray-300 rounded-md px-3 py-2"
          />
        </div>
        
        <div className="border-t pt-4">
          <div className="flex justify-between items-center mb-4">
            <span className="text-lg font-semibold">Total Amount:</span>
            <span className="text-2xl font-bold text-blue-600">${amount || '299.99'}</span>
          </div>
          
          <button 
            onClick={() => onSuccess && onSuccess()}
            className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 font-semibold"
          >
            Pay Now
          </button>
        </div>
      </div>
    </div>
  );
};

export default PayMongoCheckout; 