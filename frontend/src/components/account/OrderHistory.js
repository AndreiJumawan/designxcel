import React, { useEffect, useState } from 'react';
import apiClient from '../../services/apiClient';
import '../../styles/account.css';

const statusBadgeClass = (status) => {
  if (status === 'Cancelled') return 'status-badge status-cancelled';
  if (status === 'Pending') return 'status-badge status-pending';
  if (status === 'Completed' || status === 'Delivered') return 'status-badge status-completed';
  return 'status-badge';
};

const statusIcon = (status) => {
  if (status === 'Cancelled') return <span style={{marginRight: 6}} role="img" aria-label="cancelled">❌</span>;
  if (status === 'Pending') return <span style={{marginRight: 6}} role="img" aria-label="pending">⏳</span>;
  if (status === 'Completed' || status === 'Delivered') return <span style={{marginRight: 6}} role="img" aria-label="completed">✅</span>;
  return null;
};

const statusBorderColor = (status) => {
  if (status === 'Cancelled') return '#e74c3c';
  if (status === 'Pending') return '#f0b21b';
  if (status === 'Completed' || status === 'Delivered') return '#27ae60';
  return '#bdbdbd';
};

const orderFlow = [
  { key: 'Pending', label: 'Pending' },
  { key: 'Processing', label: 'Processing' },
  { key: 'Shipping', label: 'Shipping' },
  { key: 'Delivering', label: 'Delivering' },
  { key: 'To Receive', label: 'To Receive' },
];

const ConfirmModal = ({ open, onClose, onConfirm, countdown }) => {
  if (!open) return null;
  return (
    <div className="modal-overlay" style={{position:'fixed',top:0,left:0,right:0,bottom:0,background:'rgba(0,0,0,0.3)',zIndex:1000,display:'flex',alignItems:'center',justifyContent:'center'}}>
      <div className="modal-content" style={{background:'#fff',padding:'2rem',borderRadius:12,minWidth:320,boxShadow:'0 8px 32px rgba(0,0,0,0.18)',textAlign:'center'}}>
        <h4 style={{marginBottom:16}}>Cancel Order?</h4>
        <p style={{marginBottom:24}}>Are you sure you want to cancel this order? <br/>This action cannot be undone.</p>
        <div style={{display:'flex',justifyContent:'center',gap:16}}>
          <button className="btn btn-secondary" onClick={onClose}>No, go back</button>
          <button className="btn btn-primary" onClick={onConfirm} disabled={countdown > 0}>
            {countdown > 0 ? `OK (${countdown})` : 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
};

const DetailsModal = ({ open, onClose, order }) => {
  if (!open || !order) return null;
  const { user, address, items, Status, OrderID, OrderDate, PaymentMethod, TotalAmount, DeliveryType, DeliveryCost, DeliveryTypeName, PickupDate } = order;
  // Find the current step in the flow
  const statusIndex = orderFlow.findIndex(s => s.key.toLowerCase() === Status.toLowerCase());
  
  return (
    <div className="modal-overlay" style={{position:'fixed',top:0,left:0,right:0,bottom:0,background:'rgba(0,0,0,0.3)',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center',padding:'20px'}}>
      <div className="modal-content" style={{background:'#fff',padding:'2rem',borderRadius:16,minWidth:380,maxWidth:600,boxShadow:'0 8px 32px rgba(0,0,0,0.18)',textAlign:'left',overflowY:'auto',maxHeight:'90vh',marginTop:'60px'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
          <h4 style={{margin:0}}>Order #{OrderID} Details</h4>
          <button className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
        <div style={{marginBottom:18}}>
          <div style={{fontWeight:600}}>Order Date:</div>
                                          <div>{new Date(OrderDate).toLocaleString('en-US')}</div>
        </div>
        <div style={{marginBottom:18}}>
          <div style={{fontWeight:600}}>User Info:</div>
          <div>Name: {user?.fullName || '-'}</div>
          <div>Email: {user?.email || '-'}</div>
          <div>Phone: {user?.phoneNumber || '-'}</div>
        </div>
        <div style={{marginBottom:18}}>
          <div style={{fontWeight:600}}>Shipping Address:</div>
          {address ? (
            <div>
              <div>{address.Label ? address.Label + ': ' : ''}{[address.HouseNumber, address.Street, address.Barangay, address.City, address.Province, address.Region, address.PostalCode, address.Country].filter(Boolean).join(', ')}</div>
            </div>
          ) : <div>-</div>}
        </div>
        <div style={{marginBottom:18}}>
          <div style={{fontWeight:600,marginBottom:8}}>Products:</div>
          <div style={{display:'flex',flexDirection:'column',gap:12}}>
            {items && items.length > 0 ? items.map((item, idx) => (
              <div key={idx} style={{display:'flex',alignItems:'center',gap:16,background:'#f8f9fa',borderRadius:8,padding:'10px 12px'}}>
                {item.image ? (
                  <img src={item.image} alt={item.name} style={{width:60,height:60,objectFit:'cover',borderRadius:8,background:'#eee'}} />
                ) : (
                  <div style={{width:60,height:60,background:'#eee',borderRadius:8,display:'flex',alignItems:'center',justifyContent:'center',color:'#aaa',fontSize:24}}>🖼️</div>
                )}
                <div style={{flex:1}}>
                  <div style={{fontWeight:600}}>{item.name}</div>
                  <div style={{fontSize:13,color:'#888'}}>Qty: {item.quantity}</div>
                </div>
                <div style={{fontWeight:600,color:'#333'}}>₱{Number(item.price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
              </div>
            )) : <div>No products found.</div>}
          </div>
        </div>
        <div style={{marginBottom:18}}>
          <div style={{fontWeight:600}}>Payment Method:</div>
          <div>{PaymentMethod}</div>
        </div>
        <div style={{marginBottom:18}}>
          <div style={{fontWeight:600}}>Delivery Method:</div>
          <div>{DeliveryTypeName || 'Pick up'}</div>
        </div>
        {DeliveryType === 'pickup' && (
          <div style={{marginBottom:18}}>
            <div style={{fontWeight:600}}>Pick-up Date:</div>
            <div>{PickupDate ? new Date(PickupDate).toLocaleDateString('en-US') : '-'}</div>
          </div>
        )}
        <div style={{marginBottom:18}}>
          <div style={{fontWeight:600}}>Delivery Cost:</div>
          <div>₱{Number(DeliveryCost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <div style={{marginBottom:18}}>
          <div style={{fontWeight:600}}>Order Total:</div>
          <div>₱{Number(TotalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <div style={{marginBottom:18}}>
          <div style={{fontWeight:600,marginBottom:8}}>Order Status Flow:</div>
          <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
            {orderFlow.map((step, idx) => (
              <React.Fragment key={step.key}>
                <div style={{
                  padding:'6px 14px',
                  borderRadius:16,
                  background: idx === statusIndex ? '#f0b21b' : '#f3f4f6',
                  color: idx === statusIndex ? '#fff' : '#888',
                  fontWeight: idx === statusIndex ? 700 : 500,
                  border: idx === statusIndex ? '2px solid #f0b21b' : '1px solid #e0e0e0',
                  fontSize:14,
                  minWidth:80,
                  textAlign:'center',
                  boxShadow: idx === statusIndex ? '0 2px 8px #f0b21b33' : 'none',
                  transition:'all 0.2s',
                }}>{step.label}</div>
                {idx < orderFlow.length-1 && <span style={{fontSize:18,color:'#bbb',margin:'0 2px'}}>→</span>}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const TABS = [
  { key: 'all', label: 'All Orders' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

const SuccessModal = ({ open, onClose, message }) => {
  if (!open) return null;
  return (
    <div className="modal-overlay" style={{position:'fixed',top:0,left:0,right:0,bottom:0,background:'rgba(0,0,0,0.3)',zIndex:1000,display:'flex',alignItems:'center',justifyContent:'center'}}>
      <div className="modal-content" style={{background:'#fff',padding:'2rem',borderRadius:12,minWidth:320,boxShadow:'0 8px 32px rgba(0,0,0,0.18)',textAlign:'center'}}>
        <h4 style={{marginBottom:16}}>Order Received!</h4>
        <p style={{marginBottom:24}}>{message || 'You have successfully received your order.'}</p>
        <button className="btn btn-primary" onClick={onClose}>OK</button>
      </div>
    </div>
  );
};

const OrderHistory = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState({});
  const [modal, setModal] = useState({ open: false, orderId: null });
  const [countdown, setCountdown] = useState(5);
  const [activeTab, setActiveTab] = useState('all');
  const [detailsModal, setDetailsModal] = useState({ open: false, order: null });
  const [receiving, setReceiving] = useState({});
  const [successModal, setSuccessModal] = useState({ open: false, message: '' });

  useEffect(() => {
    const fetchOrders = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await apiClient.get('/api/customer/orders-with-items');
        if (res.success && Array.isArray(res.orders)) {
          setOrders(res.orders);
        } else {
          setOrders([]);
        }
      } catch (err) {
        setError('Failed to load orders.');
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, []);

  // Countdown effect for modal
  useEffect(() => {
    let timer;
    if (modal.open && countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [modal.open, countdown]);

  const openModal = (orderId) => {
    setModal({ open: true, orderId });
    setCountdown(5);
  };

  const closeModal = () => {
    setModal({ open: false, orderId: null });
    setCountdown(5);
  };

  const confirmCancel = async () => {
    const orderId = modal.orderId;
    setCancelling((prev) => ({ ...prev, [orderId]: true }));
    closeModal();
    try {
      const res = await apiClient.put(`/api/customer/orders/${orderId}/cancel`);
      if (res.success) {
        setOrders((prev) => prev.map(order => order.OrderID === orderId ? { ...order, Status: 'Cancelled' } : order));
      } else {
        alert(res.message || 'Failed to cancel order.');
      }
    } catch (err) {
      alert('Failed to cancel order.');
    } finally {
      setCancelling((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  // Add handler for receiving order
  const handleReceiveOrder = async (orderId) => {
    setReceiving((prev) => ({ ...prev, [orderId]: true }));
    try {
      const res = await apiClient.put(`/api/customer/orders/${orderId}/receive`);
      if (res.success) {
        setOrders((prev) => prev.map(order => order.OrderID === orderId ? { ...order, Status: 'Completed' } : order));
        setSuccessModal({ open: true, message: 'Order has been marked as completed. Thank you for confirming receipt!' });
      } else {
        alert(res.message || 'Failed to mark order as received.');
      }
    } catch (err) {
      alert('Failed to mark order as received.');
    } finally {
      setReceiving((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  let filteredOrders = orders;
  if (activeTab === 'completed') {
    filteredOrders = orders.filter(order => order.Status === 'Completed' || order.Status === 'Delivered');
  } else if (activeTab === 'cancelled') {
    filteredOrders = orders.filter(order => order.Status === 'Cancelled');
  } else if (activeTab === 'all') {
    filteredOrders = orders.filter(order => order.Status !== 'Cancelled');
  }

  if (loading) return <div className="loading-state">Loading orders...</div>;
  if (error) return <div className="empty-state">{error}</div>;
  if (!orders.length) return <div className="empty-state">No orders found.</div>;

  return (
    <div>
      <h3 className="section-title">Order History</h3>
      <div className="order-history-tabs" style={{display:'flex',gap:8,marginBottom:24}}>
        {TABS.map(tab => (
          <button
            key={tab.key}
            className={`btn btn-secondary${activeTab === tab.key ? ' active-tab' : ''}`}
            style={activeTab === tab.key ? {background:'#f0b21b',color:'#fff',fontWeight:600} : {}}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="orders-list">
        {filteredOrders.length === 0 ? (
          <div className="empty-state">No orders found for this tab.</div>
        ) : filteredOrders.map(order => (
          <div
            key={order.OrderID}
            className="order-card"
            style={{
              borderLeft: `8px solid ${statusBorderColor(order.Status)}`,
              marginBottom: '2rem',
              boxShadow: '0 4px 18px rgba(0,0,0,0.07)',
              background: '#fff',
              transition: 'box-shadow 0.2s, border-color 0.2s',
            }}
          >
            <div className="order-header">
              <div>
                <div className="order-number">Order #{order.OrderID}</div>
                                                <div className="order-date">Placed on {new Date(order.OrderDate).toLocaleDateString('en-US', { timeZone: 'Asia/Manila' })}</div>
              </div>
              <div>
                <span className={statusBadgeClass(order.Status)}>
                  {statusIcon(order.Status)}
                  {order.Status}
                </span>
              </div>
            </div>
            <div className="order-items">
              {order.items && order.items.length > 0 ? order.items.map((item, idx) => (
                <div key={idx} className="order-item">
                  <div className="item-details">
                    <div className="item-name">{item.name}</div>
                    <div className="item-quantity">Qty: {item.quantity}</div>
                  </div>
                  <div className="item-price">₱{Number(item.price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                </div>
              )) : <div className="order-item">No products found.</div>}
            </div>
            <div className="order-footer">
              <div className="order-total">Total: ₱{Number(order.TotalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
              <div className="order-actions">
                <button
                  className="btn btn-secondary"
                  style={{marginRight:8}}
                  onClick={() => setDetailsModal({ open: true, order })}
                >
                  View Order Details
                </button>
                {order.Status !== 'Cancelled' && (
                  <button
                    className="btn btn-primary"
                    disabled={cancelling[order.OrderID]}
                    onClick={() => openModal(order.OrderID)}
                  >
                    {cancelling[order.OrderID] ? 'Cancelling...' : 'Cancel'}
                  </button>
                )}
                {order.Status === 'Cancelled' && (
                  <span className="btn btn-secondary" disabled>Cancelled</span>
                )}
                {/* Add Receive Order button for status 'Receive' */}
                {order.Status === 'Receive' && (
                  <button
                    className="btn btn-success"
                    style={{marginLeft:8, background:'#27ae60', color:'#fff', fontWeight:600, borderRadius:6, minWidth:120}}
                    disabled={receiving[order.OrderID]}
                    onClick={() => handleReceiveOrder(order.OrderID)}
                  >
                    {receiving[order.OrderID] ? 'Processing...' : 'Receive Order'}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <ConfirmModal
        open={modal.open}
        onClose={closeModal}
        onConfirm={confirmCancel}
        countdown={countdown}
      />
      <DetailsModal
        open={detailsModal.open}
        onClose={() => setDetailsModal({ open: false, order: null })}
        order={detailsModal.order}
      />
      <SuccessModal
        open={successModal.open}
        onClose={() => setSuccessModal({ open: false, message: '' })}
        message={successModal.message}
      />
    </div>
  );
};

export default OrderHistory; 