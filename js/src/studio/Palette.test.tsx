import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { schema } from '../test/builders';
import type { PaletteGroup } from '../types';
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

  describe('3.2 sections and badges', () => {
    const catalog = [
      ...testCatalog,
      schema('on.request', { category: 'trigger', label: 'On request', description: 'Run by hand', icon: 'request', inputs: [], group: 'when', badge: 'new' }),
      schema('on.schedule', { category: 'trigger', label: 'On schedule', description: 'At a set time', icon: 'schedule', inputs: [], group: 'when', badge: 'new' }),
      schema('ai.analyze', { category: 'ai', label: 'Analyze with AI', description: 'Structured data', icon: 'analyze', badge: 'Beta' }),
      schema('respond', { category: 'flow', label: 'Respond', description: 'The answer', icon: 'response', outputs: [], group: 'response', badge: 'new' }),
    ];
    const groups: PaletteGroup[] = [
      { id: 'when', label: 'When', category: 'trigger' },
      { id: 'condition', label: 'If' },
      { id: 'response', label: 'Response' },
    ];

    it('orders the host groups first, then the remaining categories; a group named like a category takes its entries', () => {
      render(<Palette catalog={catalog} groups={groups} onAdd={vi.fn()} />);
      expect(groupTitles()).toEqual(['When', 'If', 'Response', 'Trigger', 'AI', 'Actions', 'Flow']);
      expect(within(screen.getByRole('group', { name: 'When' })).getAllByRole('button').map((b) => b.querySelector('.fs-palette__label')!.textContent)).toEqual(['On request', 'On schedule']);
      expect(within(screen.getByRole('group', { name: 'If' })).getByRole('button', { name: 'AND/OR conditions' })).toBeInTheDocument();
      expect(screen.getByRole('group', { name: 'Response' }).querySelector('.fs-dot--flow')).not.toBeNull();
      expect(screen.getByRole('group', { name: 'When' }).querySelector('.fs-dot--trigger')).not.toBeNull();
    });

    it('an unknown group falls back to the category section', () => {
      render(<Palette catalog={[schema('x', { category: 'action', label: 'X', group: 'nowhere' })]} groups={groups} onAdd={vi.fn()} />);
      expect(groupTitles()).toEqual(['Actions']);
    });

    it('shows a translatable "new" badge or the badge text, read with the entry name', () => {
      render(<Palette catalog={catalog} groups={groups} onAdd={vi.fn()} />);
      expect(screen.getByRole('button', { name: 'On request New' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Analyze with AI Beta' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Notify' }).querySelector('.fs-entry-badge')).toBeNull();
    });

    it('draws the new builtin icons', () => {
      render(<Palette catalog={catalog} groups={groups} onAdd={vi.fn()} />);
      const drawn = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) }).querySelector('[data-fs-icon]')!.getAttribute('data-fs-icon');
      expect(drawn('On request')).toBe('request');
      expect(drawn('On schedule')).toBe('schedule');
      expect(drawn('Analyze with AI')).toBe('analyze');
      expect(drawn('Respond')).toBe('response');
    });
  });
});
