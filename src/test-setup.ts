import '@testing-library/jest-dom/vitest';

// The app picks its language and holiday country from the device on first launch;
// unit tests expect a Vietnamese phone.
Object.defineProperty(navigator, 'languages', { value: ['vi-VN'], configurable: true });
Object.defineProperty(navigator, 'language', { value: 'vi-VN', configurable: true });
