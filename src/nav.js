import { createNavigationContainerRef, StackActions } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

/**
 * Go to a bottom-tab screen. React Navigation 7's `navigate` would push a second copy of the tab
 * navigator on top of the stack, so we pop back to the existing one instead.
 */
export function goTab(screen, params) {
  if (!navigationRef.isReady()) return;
  navigationRef.dispatch(StackActions.popTo('Tabs', { screen, params }));
}

/** A public-stack screen to open right after logging out (e.g. "Offer your services" while signed in as a customer). */
export const afterLogout = { current: null };
