import { render, screen } from '@testing-library/react';
import App from '../App';

describe('App', () => {
  it('renders the PDF Editor heading', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /pdf editor/i })).toBeInTheDocument();
  });

  it('renders the welcome message', () => {
    render(<App />);
    expect(screen.getByText(/welcome to the pdf editor application/i)).toBeInTheDocument();
  });
});
