import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CurrentFamily } from '../data/current';

const apply = vi.fn<(id: string, u: Record<string, unknown>) => Promise<string>>(() =>
  Promise.resolve('saved'),
);
vi.mock('../data/families', () => ({
  applyFamilyUpdates: (id: string, u: Record<string, unknown>) => apply(id, u),
  randomId: () => Math.random().toString(36).slice(2, 14).padEnd(12, 'x'),
}));

const { ImportBackup } = await import('./ImportBackup');

const fam = {
  id: 'fam00000000000000000',
  status: 'ready',
  family: null,
  generations: {},
  fromCache: false,
  people: {
    thanAAAAAAAA: { name: 'Nguyễn Thận', gender: 'm' },
    thanh2AAAAAA: { name: 'Nguyễn Văn Thành', gender: 'm', fatherId: 'thanAAAAAAAA' },
  },
} as unknown as CurrentFamily;

const backup = {
  app: 'giaphagiadinh.com',
  format: 1,
  meta: { name: 'Sổ tay' },
  people: {
    p010: { name: 'Nguyễn Chiển', gender: 'm' },
    p107: { name: 'Nguyễn Thận', gender: 'm', fatherId: 'p010' },
    p220: { name: 'Nguyễn Văn Thành', gender: 'm', fatherId: 'p107' },
  },
};

describe('ImportBackup', () => {
  it('suggests the matches, then writes one update with the new person', async () => {
    const { container } = render(<ImportBackup fam={fam} />);
    const input = container.querySelector('input[type=file]') as HTMLInputElement;
    const file = new File([JSON.stringify(backup)], 'b.json', { type: 'application/json' });
    fireEvent.change(input, { target: { files: [file] } });
    await screen.findByTestId('import-plan');
    expect(screen.getByTestId('import-plan')).toHaveTextContent('Sẽ thêm 1 người mới, nối 2');
    fireEvent.click(screen.getByTestId('import-confirm'));
    await waitFor(() => expect(apply).toHaveBeenCalledTimes(1));
    const updates = apply.mock.calls[0][1];
    const added = Object.entries(updates).find(([k]) => /^people\/[^/]+$/.test(k));
    expect(added?.[1]).toMatchObject({ name: 'Nguyễn Chiển' });
    expect(updates['people/thanAAAAAAAA/fatherId']).toBe(added?.[0].split('/')[1]);
  });
});
