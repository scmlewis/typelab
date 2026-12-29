import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_TIMED_CONFIG } from '@/engine/config';
import { DEFAULT_SETTINGS } from '@/features/settings/settings';
import { CommandPalette } from '@/features/typing/CommandPalette';

describe('CommandPalette', () => {
  const baseProps = () => ({
    open: true,
    config: DEFAULT_TIMED_CONFIG,
    appearance: DEFAULT_SETTINGS.appearance,
    presets: [],
    onClose: vi.fn(),
    onChangeConfig: vi.fn(),
    onOpenCustomText: vi.fn(),
    onRestart: vi.fn(),
    onRepeat: vi.fn(),
    onApplyPreset: vi.fn(),
    onUpdateAppearance: vi.fn(),
  });

  it('filters commands by search query and runs the selected command on Enter', () => {
    const props = baseProps();
    render(<CommandPalette {...props} />);

    const input = screen.getByLabelText('Search commands');

    fireEvent.change(input, { target: { value: 'strict' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(props.onChangeConfig).toHaveBeenCalledWith(
      expect.objectContaining({ errorPolicy: 'strict' }),
    );
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape without running any command', () => {
    const props = baseProps();
    render(<CommandPalette {...props} />);

    const input = screen.getByLabelText('Search commands');

    fireEvent.keyDown(input, { key: 'Escape' });

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onChangeConfig).not.toHaveBeenCalled();
  });

  it('toggles appearance settings such as focus mode', () => {
    const props = baseProps();
    render(<CommandPalette {...props} />);

    const input = screen.getByLabelText('Search commands');

    fireEvent.change(input, { target: { value: 'focus' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(props.onUpdateAppearance).toHaveBeenCalledWith({ focusMode: false });
  });
});
