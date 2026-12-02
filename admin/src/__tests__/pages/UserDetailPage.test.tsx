import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { UserDetailPage } from '@/pages/UserDetailPage';

const mockUser = vi.fn();
const mockSupportUser = vi.fn();
const mockUpdateUser = vi.fn();

vi.mock('@/lib/api', () => ({
  adminApi: {
    user: (id: string) => mockUser(id),
    updateUser: (id: string, body: { market: string }) => mockUpdateUser(id, body),
  },
  supportApi: { user: (id: string) => mockSupportUser(id) },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useOutletContext: () => ({ role: 'admin' as const }),
  };
});

describe('UserDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser.mockResolvedValue({
      id: 'u1',
      name: 'User',
      email: 'u@x.com',
      market: 'BR',
      plan: 'PRO',
      disabledAt: null,
      onboardingCompletedAt: null,
      createdAt: '',
      leadsUsed: 0,
      leadsLimit: 100,
      companyName: null,
      productService: null,
      targetAudience: null,
      mainBenefit: null,
      updatedAt: '',
      workspaces: [],
      _count: { workspaces: 1, analyses: 0, searchHistory: 0 },
    });
  });

  it('loads and shows user detail when admin', async () => {
    render(
      <MemoryRouter initialEntries={['/users/u1']}>
        <Routes>
          <Route path="/users/:id" element={<UserDetailPage />} />
        </Routes>
      </MemoryRouter>
    );
    await screen.findByText('u@x.com', {}, { timeout: 3000 });
    expect(mockUser).toHaveBeenCalledWith('u1');
  });

  it('updates the market without losing user details or workspaces', async () => {
    mockUser.mockResolvedValue({
      id: 'u1',
      name: 'User',
      email: 'u@x.com',
      market: 'BR',
      plan: 'PRO',
      disabledAt: null,
      onboardingCompletedAt: null,
      createdAt: '',
      leadsUsed: 2,
      leadsLimit: 100,
      companyName: 'Empresa',
      workspaces: [{ workspace: { id: 'w1', name: 'Workspace' } }],
    });
    mockUpdateUser.mockResolvedValue({ id: 'u1', market: 'US' });
    render(
      <MemoryRouter initialEntries={['/users/u1']}>
        <Routes>
          <Route path="/users/:id" element={<UserDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(await screen.findByRole('combobox'), { target: { value: 'US' } });

    expect(mockUpdateUser).toHaveBeenCalledWith('u1', { market: 'US' });
    await screen.findByText('Região atualizada com sucesso.');
    expect(screen.getByRole('combobox')).toHaveValue('US');
    expect(screen.getByText('Workspace')).toBeInTheDocument();
    expect(screen.getByText('2 / 100')).toBeInTheDocument();
  });

  it('allows changing the market for a user without workspaces', async () => {
    mockUpdateUser.mockResolvedValue({ id: 'u1', market: 'US' });
    render(
      <MemoryRouter initialEntries={['/users/u1']}>
        <Routes>
          <Route path="/users/:id" element={<UserDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(await screen.findByRole('combobox'), { target: { value: 'US' } });
    await screen.findByText('Região atualizada com sucesso.');
    expect(screen.getByRole('combobox')).toHaveValue('US');
    expect(mockUpdateUser).toHaveBeenCalledWith('u1', { market: 'US' });
  });

  it('keeps the previous market and shows an error when the update fails', async () => {
    mockUpdateUser.mockRejectedValue(new Error('Erro ao salvar'));
    render(
      <MemoryRouter initialEntries={['/users/u1']}>
        <Routes>
          <Route path="/users/:id" element={<UserDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(await screen.findByRole('combobox'), { target: { value: 'US' } });
    await screen.findByText('Erro ao salvar');
    await waitFor(() => expect(screen.getByRole('combobox')).not.toBeDisabled());
    expect(screen.getByRole('combobox')).toHaveValue('BR');
  });
});
