# Contact Form Setup Guide

## Overview

The contact form has been successfully implemented with email validation and sending capabilities. When users submit the form, it will:

1. Validate the email address on both client and server side
2. Store the submission in the database
3. Send an email notification to design.xcel01@gmail.com

## Setup Instructions

### 1. Database Setup

Run the SQL script to create the ContactSubmissions table:

```sql
-- Run this in your SQL Server Management Studio
-- File: contact_submissions_schema.sql
```

### 2. Email Configuration

To enable email sending, you need to configure Gmail SMTP:

1. **Enable 2-Factor Authentication** on your Gmail account
2. **Generate an App Password**:

   - Go to https://myaccount.google.com/apppasswords
   - Select "Mail" and "Other (Custom name)"
   - Enter "Design Excellence Contact Form"
   - Copy the generated 16-character password

3. **Create Environment File**:
   - Create a `.env` file in the `backend` directory
   - Add the following content:
   ```
   EMAIL_USER=design.xcel01@gmail.com
   EMAIL_PASS=your-16-character-app-password
   ```

### 3. Install Dependencies

The required dependencies are already installed:

- `nodemailer` - For sending emails

### 4. Test the Form

1. Start the backend server: `npm start` (in backend directory)
2. Start the frontend: `npm start` (in frontend directory)
3. Navigate to the contact page
4. Fill out and submit the form
5. Check your email (design.xcel01@gmail.com) for the notification

## Features Implemented

### ✅ Email Validation

- **Client-side validation**: Real-time email format checking
- **Server-side validation**: Comprehensive email validation including:
  - RFC-compliant email regex
  - Domain validation
  - Common invalid pattern detection

### ✅ Form Functionality

- **Real-time feedback**: Success/error messages with icons
- **Loading states**: Disabled form during submission with spinner
- **Form reset**: Clears form after successful submission
- **Error handling**: Network and validation error handling

### ✅ Email Notifications

- **Professional HTML email**: Styled email template with company branding
- **Complete information**: Name, email, message, and timestamp
- **Error resilience**: Form still works if email fails

### ✅ Database Storage

- **Contact submissions table**: Stores all form submissions
- **Status tracking**: New, responded, etc.
- **Timestamps**: Created and updated timestamps
- **Response tracking**: Space for admin responses

## API Endpoint

**POST** `/api/contact`

**Request Body:**

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "message": "Hello, I'm interested in your office furniture."
}
```

**Response:**

```json
{
  "success": true,
  "message": "Thank you for your message! We will get back to you soon."
}
```

## Troubleshooting

### Email Not Sending

1. Check if `.env` file exists in backend directory
2. Verify EMAIL_USER and EMAIL_PASS are correct
3. Ensure Gmail App Password is valid
4. Check server logs for email errors

### Form Not Submitting

1. Check browser console for JavaScript errors
2. Verify backend server is running on port 5000
3. Check network tab for API call failures

### Database Issues

1. Ensure ContactSubmissions table exists
2. Check database connection in server logs
3. Verify SQL Server is running

## Security Notes

- Email validation prevents spam and invalid submissions
- Form data is sanitized before database storage
- App passwords are more secure than regular passwords
- No sensitive data is logged in console

## Next Steps

Consider implementing:

- Admin panel to view and respond to contact submissions
- Email templates for different types of inquiries
- Rate limiting to prevent spam
- CAPTCHA for additional security
