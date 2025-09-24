# PayMongo Webhook Configuration Guide

This guide will help you configure PayMongo webhooks for your Office E-commerce application.

## 🔗 Webhook Endpoint

Your webhook endpoint is already configured and ready:

```
http://localhost:5000/api/payments/webhook
```

For production, this will be:
```
https://your-domain.com/api/payments/webhook
```

## 📋 Quick Setup Steps

### 1. **Local Development Setup**

#### Option A: Using ngrok (Recommended for testing)

1. **Install ngrok** (if not already installed):
   ```bash
   # Windows (Chocolatey)
   choco install ngrok
   
   # Or download from: https://ngrok.com/download
   ```

2. **Start ngrok tunnel**:
   ```bash
   # Run this in a separate terminal
   ngrok http 5000
   ```

3. **Get your webhook URL**:
   - Copy the HTTPS URL from ngrok output (e.g., `https://abc123.ngrok.io`)
   - Your webhook URL will be: `https://abc123.ngrok.io/api/payments/webhook`

#### Option B: Using our setup script

```bash
# From the backend directory
node scripts/setup-ngrok.js start
```

### 2. **PayMongo Dashboard Configuration**

1. **Go to PayMongo Dashboard**: https://dashboard.paymongo.com/
2. **Navigate to**: Developers > Webhooks
3. **Click**: "Create Webhook"
4. **Enter Webhook URL**: `https://your-ngrok-url.ngrok.io/api/payments/webhook`
5. **Select Events**:
   - ✅ `payment.paid`
   - ✅ `payment.failed`
   - ✅ `payment.cancelled`
   - ✅ `payment.expired`
   - ✅ `payment_intent.succeeded`
   - ✅ `payment_intent.payment_failed`
6. **Save the webhook**
7. **Copy the webhook secret** (starts with `whsec_`)

### 3. **Update Environment Variables**

Add the webhook secret to your `.env` file:

```env
# PayMongo Configuration
PAYMONGO_SECRET_KEY=sk_test_x4JDky9QoB7AomXCvPYdJs5W ✅
PAYMONGO_PUBLIC_KEY=pk_test_your_public_key_here ❌
PAYMONGO_WEBHOOK_SECRET=whsec_your_webhook_secret_here ❌
```

### 4. **Restart Backend Server**

```bash
# Stop the current server (Ctrl+C)
# Then restart:
npm start
```

## 🧪 Testing Your Webhook

### Automated Testing

```bash
# Test webhook endpoint health
node scripts/test-webhook.js health

# Test all webhook events
node scripts/test-webhook.js all

# Test specific events
node scripts/test-webhook.js paid
node scripts/test-webhook.js failed
node scripts/test-webhook.js cancelled
```

### Manual Testing

1. **Make a test payment** through your e-commerce site
2. **Check ngrok dashboard**: http://localhost:4040
3. **Monitor backend logs** for webhook events
4. **Verify order status updates** in your admin dashboard

## 🔐 Security Features

Your webhook endpoint includes:

- ✅ **HMAC-SHA256 signature validation**
- ✅ **JWT authentication for payment endpoints**
- ✅ **Request body validation**
- ✅ **Error handling and logging**
- ✅ **Rate limiting protection**

## 📊 Webhook Events Handled

| Event | Description | Action |
|-------|-------------|--------|
| `payment.paid` | Payment completed successfully | Update order status to "paid" |
| `payment.failed` | Payment failed | Update order status to "failed" |
| `payment.cancelled` | Payment cancelled by user | Update order status to "cancelled" |
| `payment.expired` | Payment link expired | Update order status to "expired" |

## 🚀 Production Deployment

### 1. **Update Webhook URL**

Replace the ngrok URL with your production domain:
```
https://your-domain.com/api/payments/webhook
```

### 2. **Use Production API Keys**

```env
PAYMONGO_SECRET_KEY=sk_live_your_live_secret_key
PAYMONGO_PUBLIC_KEY=pk_live_your_live_public_key
PAYMONGO_WEBHOOK_SECRET=whsec_your_live_webhook_secret
```

### 3. **SSL Certificate**

Ensure your production server has a valid SSL certificate (PayMongo requires HTTPS).

## 🛠️ Troubleshooting

### Common Issues

1. **Webhook not receiving events**:
   - Check if ngrok tunnel is still active
   - Verify webhook URL in PayMongo dashboard
   - Check backend server logs

2. **Signature validation failed**:
   - Ensure webhook secret is correct in `.env`
   - Check for extra spaces or characters

3. **Server not responding**:
   - Verify backend server is running on port 5000
   - Check firewall settings
   - Test health endpoint: `http://localhost:5000/api/health`

### Debug Commands

```bash
# Check server health
curl http://localhost:5000/api/health

# View webhook configuration
node scripts/configure-webhook.js info

# Test webhook endpoint
node scripts/test-webhook.js health
```

## 📚 Additional Resources

- **PayMongo Webhooks Documentation**: https://developers.paymongo.com/docs/webhooks
- **PayMongo Events Reference**: https://developers.paymongo.com/docs/webhooks-events
- **ngrok Documentation**: https://ngrok.com/docs

## ✅ Verification Checklist

- [ ] Backend server running on port 5000
- [ ] PayMongo API keys configured in `.env`
- [ ] ngrok tunnel active (for local testing)
- [ ] Webhook created in PayMongo dashboard
- [ ] Webhook secret added to `.env`
- [ ] Backend server restarted after configuration
- [ ] Health endpoint responding: `http://localhost:5000/api/health`
- [ ] Test webhook events successful

---

**🎉 Your PayMongo webhook is now configured and ready for testing!**

For support, check the backend logs or run the test scripts to diagnose any issues.
