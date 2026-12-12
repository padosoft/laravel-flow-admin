import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Palette } from './Palette';
import { testCatalog } from './testCatalog';

const groupTitles = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

describe('Palette', () => {
  it('groups by category in fixed order and filters by search ignoring case and accents', async () => {
    render(<Palette catalog={testCatalog} onAdd={vi.fn()} />);
    expect(groupTitles()).toEqual(['Trigger', 'Conditions', 'AI', 'Actions', 'Flow']);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search blocks' }), 'NOTÍF');
    expect(groupTitles()).toEqual(['Actions']);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Notify']);
  });

  it('searches descriptions too and shows an empty state', async () => {
    render(<Palette catalog={testCatalog} onAdd={vi.fn()} />);
    await userEvent.type(screen.getByRole('searchbox'), 'pause');
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Wait']);
    await userEvent.clear(screen.getByRole('searchbox'));
    await userEvent.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText('No block matches your search')).toBeInTheDocument();
  });

  it('a disabled item shows its reason and cannot be added', async () => {
    const onAdd = vi.fn();
    render(<Palette catalog={testCatalog} onAdd={onAdd} />);
    const item = screen.getByRole('button', { name: 'Create refund' });
    expect(item).toHaveAttribute('aria-disabled', 'true');
    expect(item).toHaveAttribute('title', 'Missing permission «Refunds»');
    expect(item).toHaveAttribute('draggable', 'false');
    await userEvent.click(item);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('Enter and click add the type; items are draggable with the type', async () => {
    const onAdd = vi.fn();
    render(<Palette catalog={testCatalog} onAdd={onAdd} />);
    const actions = screen.getByRole('group', { name: 'Actions' });
    const notify = within(actions).getByRole('button', { name: 'Notify' });
    notify.focus();
    await userEvent.keyboard('{Enter}');
    expect(onAdd).toHaveBeenLastCalledWith('notify');
    expect(notify).toHaveAttribute('draggable', 'true');
  });
});
