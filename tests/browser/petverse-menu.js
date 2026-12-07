export function dockButton(game, name) {
  return game.getByRole('navigation', { name: 'Petverse menus' }).getByRole('button', { name, exact: true });
}

export async function openMoreMenu(game, name, keyboard = false) {
  const menu = game.locator('.pv-more-grid');
  const activate = button => keyboard ? button.press('Enter') : button.click();
  if (!await menu.isVisible()) await activate(dockButton(game, 'More'));
  await activate(menu.getByRole('button', { name, exact: true }));
}
