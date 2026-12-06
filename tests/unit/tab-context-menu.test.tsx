import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

import { TabContextMenu } from '../../src/components/DocumentTabs/TabContextMenu';

function setup(options: { tabCount?: number; docId?: string } = {}) {
  const tabCount = options.tabCount ?? 3;
  const docId = options.docId ?? 'doc-1';
  const scope = document.createElement('div');
  document.body.appendChild(scope);

  const buttons = Array.from({ length: tabCount }, (_, index) => {
    const button = document.createElement('button');
    button.setAttribute('data-doc-id', `doc-${index}`);
    button.textContent = `tab-${index}`;
    scope.appendChild(button);
    return button;
  });

  const onClose = vi.fn();
  const onCloseOthers = vi.fn();
  const onCloseAll = vi.fn();
  const scopeRef = { current: scope };
  const view = render(
    <TabContextMenu
      scopeRef={scopeRef}
      onClose={onClose}
      onCloseOthers={onCloseOthers}
      onCloseAll={onCloseAll}
    />,
  );

  const index = Number(docId.slice('doc-'.length));
  const open = () => fireEvent.contextMenu(buttons[index]!, { clientX: 40, clientY: 40 });

  return { scope, buttons, open, onClose, onCloseOthers, onCloseAll, view };
}

describe('TabContextMenu', () => {
  it('opens on right-click and reports the tab that was clicked', () => {
    const { open, onClose } = setup();
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledWith('doc-1');
  });

  it('reports the right-clicked tab, not the active one, for Close Other Tabs', () => {
    const { open, onCloseOthers } = setup({ docId: 'doc-2' });
    open();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close Other Tabs' }));
    expect(onCloseOthers).toHaveBeenCalledWith('doc-2');
  });

  it('disables Close Other Tabs when there is only one tab', () => {
    const { open } = setup({ tabCount: 1, docId: 'doc-0' });
    open();
    expect(screen.getByRole('menuitem', { name: 'Close Other Tabs' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Close All Tabs' })).toBeEnabled();
  });

  it('closes on Escape without acting', () => {
    const { open, onCloseAll } = setup();
    open();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onCloseAll).not.toHaveBeenCalled();
  });

  it('does nothing when the right-click misses a tab', () => {
    const { scope } = setup();
    fireEvent.contextMenu(scope, { clientX: 5, clientY: 5 });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('renders outside the element it watches', () => {
    const { open, scope } = setup();
    open();
    const menu = screen.getByRole('menu');
    // The tablist owns a keydown handler that switches tabs on arrows, so the
    // menu must not be inside it.
    expect(scope.contains(menu)).toBe(false);
  });

  it('swallows the keys the tab strip would act on while it is open', () => {
    // Rendering outside the tablist is not enough: the right-click leaves focus
    // inside it, so a keydown still bubbles through the tablist handler and
    // switches the active tab underneath an open menu.
    const container = document.createElement('div');
    container.setAttribute('role', 'tablist');
    const onTablistKey = vi.fn();
    container.addEventListener('keydown', onTablistKey);
    document.body.appendChild(container);

    const tab = document.createElement('button');
    tab.setAttribute('data-doc-id', 'doc-0');
    container.appendChild(tab);

    render(
      <TabContextMenu
        scopeRef={{ current: container }}
        onClose={vi.fn()}
        onCloseOthers={vi.fn()}
        onCloseAll={vi.fn()}
      />,
    );

    fireEvent.contextMenu(tab, { clientX: 10, clientY: 10 });
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.keyDown(tab, { key: 'ArrowRight' });

    expect(onTablistKey).not.toHaveBeenCalled();
  });

  it('leaves the keys alone once it is closed', () => {
    const container = document.createElement('div');
    const onKey = vi.fn();
    container.addEventListener('keydown', onKey);
    document.body.appendChild(container);

    render(
      <TabContextMenu
        scopeRef={{ current: container }}
        onClose={vi.fn()}
        onCloseOthers={vi.fn()}
        onCloseAll={vi.fn()}
      />,
    );

    fireEvent.keyDown(container, { key: 'ArrowRight' });
    expect(onKey).toHaveBeenCalled();
  });
});
