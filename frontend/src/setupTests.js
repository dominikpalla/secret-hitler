// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom/extend-expect';

// jsdom has no cryptographic generator, but the game draws its cards from it.
Object.defineProperty(window, 'crypto', { value: require('crypto').webcrypto });

// jsdom does not know media queries either.
window.matchMedia = () => ({ matches: false });
