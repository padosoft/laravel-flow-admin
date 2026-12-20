import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Icon, resolveIcon } from './Icon';

describe('Icon', () => {
  it('draws a builtin for every standard category and a fallback otherwise', () => {
    for (const name of ['trigger', 'condition', 'action', 'flow', 'ai', 'approval', 'notification']) expect(resolveIcon(name)).toBe(name);
    expect(resolveIcon('bell')).toBe('notification');
    for (const name of ['request', 'schedule', 'response', 'analyze', 'table', 'export']) expect(resolveIcon(name)).toBe(name);
    expect(resolveIcon('clock')).toBe('schedule');
    expect(resolveIcon('send')).toBe('response');
    expect(resolveIcon('recipe')).toBe('table');
    expect(resolveIcon('download')).toBe('export');
    expect(resolveIcon('hand')).toBe('approval');
    expect(resolveIcon('something-custom', 'ai')).toBe('ai');
    expect(resolveIcon('something-custom')).toBe('fallback');
    expect(resolveIcon(undefined, 'unknown-category')).toBe('fallback');
  });

  it('renders an inline SVG that keeps the fs-icon-{name} class and uses currentColor', () => {
    const { container } = render(<Icon name="inbox" category="trigger" />);
    const span = container.querySelector('span.fs-icon.fs-icon-inbox')!;
    expect(span).toHaveAttribute('data-fs-icon', 'trigger');
    expect(span).toHaveAttribute('aria-hidden', 'true');
    const svg = span.querySelector('svg.fs-icon__svg')!;
    expect(svg).toHaveAttribute('stroke', 'currentColor');
    expect(svg.querySelector('path')!.getAttribute('d')).toMatch(/^M/);
  });
});
