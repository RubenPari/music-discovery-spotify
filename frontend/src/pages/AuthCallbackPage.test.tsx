import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { tokenStore } from '../api/client';
import AuthCallbackPage from './AuthCallbackPage';

const renderCallback = () =>
  render(
    <MemoryRouter initialEntries={['/auth/callback']}>
      <Routes>
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/" element={<div>HOME</div>} />
        <Route path="/login" element={<div>LOGIN</div>} />
      </Routes>
    </MemoryRouter>
  );

describe('AuthCallbackPage', () => {
  beforeEach(() => tokenStore.clear());

  it('salva i token dal fragment e naviga alla home', async () => {
    window.location.hash = '#access=acc-1&refresh=ref-1';
    renderCallback();

    expect(await screen.findByText('HOME')).toBeInTheDocument();
    expect(tokenStore.access).toBe('acc-1');
    expect(tokenStore.refresh).toBe('ref-1');
  });

  it('senza token nel fragment torna al login con errore', async () => {
    window.location.hash = '';
    renderCallback();
    expect(await screen.findByText('LOGIN')).toBeInTheDocument();
    expect(tokenStore.access).toBeNull();
  });
});
