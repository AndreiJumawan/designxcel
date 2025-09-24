import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Captcha from './Captcha';

// Mock the onCaptchaVerified callback
const mockOnCaptchaVerified = jest.fn();
const mockOnReset = jest.fn();

describe('Captcha Component', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('renders captcha challenge', () => {
        render(
            <Captcha 
                onCaptchaVerified={mockOnCaptchaVerified}
                isVerified={false}
                onReset={mockOnReset}
            />
        );

        expect(screen.getByText('Security Verification')).toBeInTheDocument();
        expect(screen.getByText('Verify')).toBeInTheDocument();
        expect(screen.getByText('New Challenge')).toBeInTheDocument();
    });

    test('generates math challenge', () => {
        render(
            <Captcha 
                onCaptchaVerified={mockOnCaptchaVerified}
                isVerified={false}
                onReset={mockOnReset}
            />
        );

        // Should display numbers and operator
        const question = screen.getByText(/=/);
        expect(question).toBeInTheDocument();
    });

    test('shows error for empty input', () => {
        render(
            <Captcha 
                onCaptchaVerified={mockOnCaptchaVerified}
                isVerified={false}
                onReset={mockOnReset}
            />
        );

        const verifyButton = screen.getByText('Verify');
        fireEvent.click(verifyButton);

        expect(screen.getByText('Please enter the answer')).toBeInTheDocument();
    });

    test('shows success when verified', () => {
        render(
            <Captcha 
                onCaptchaVerified={mockOnCaptchaVerified}
                isVerified={true}
                onReset={mockOnReset}
            />
        );

        expect(screen.getByText('Verification Complete')).toBeInTheDocument();
        expect(screen.queryByText('Verify')).not.toBeInTheDocument();
    });
}); 