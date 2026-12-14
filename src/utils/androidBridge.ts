export type ModalState = 'none' | 'menu' | 'skills' | 'armory';
export type GameBodyState = 'title' | 'playing' | 'paused' | 'gameover';
export type BackButtonAction = 'close_modal' | 'pause' | 'resume' | 'minimize';

export function resolveBodyState(params: {
  activeModal: ModalState;
  hasEnteredBattle: boolean;
  isGameOver: boolean;
}): GameBodyState {
  if (params.isGameOver && params.activeModal === 'none') {
    return 'gameover';
  }
  if (params.activeModal === 'menu' && !params.hasEnteredBattle) {
    return 'title';
  }
  if (params.activeModal !== 'none') {
    return 'paused';
  }
  return 'playing';
}

export function resolveAndroidBackAction(params: {
  activeModal: ModalState;
  hasEnteredBattle: boolean;
  isGameOver: boolean;
}): BackButtonAction {
  if (params.activeModal === 'skills' || params.activeModal === 'armory') {
    return 'close_modal';
  }
  if (params.activeModal === 'none' && !params.isGameOver) {
    return 'pause';
  }
  if (params.activeModal === 'menu' && params.hasEnteredBattle) {
    return 'resume';
  }
  return 'minimize';
}

export function isAutostartEnabled(search: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search);
  return params.get('autostart') === '1';
}
