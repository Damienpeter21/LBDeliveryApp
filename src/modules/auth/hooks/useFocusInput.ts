import { useCallback, useContext, useEffect } from 'react';
import { TextInput } from 'react-native';
import { NavigationContext } from '@react-navigation/native';

type FocusableInputRef = React.RefObject<React.ComponentRef<typeof TextInput> | null>;

/**
 * Focuses an input ref reliably after React Navigation screen transitions (~180ms)
 * and cleans up any pending timers on blur or unmount.
 */
export function useFocusOnScreenEnter(
  inputRef: FocusableInputRef,
  enabled = true,
  delayMs = 180,
): void {
  const navigation = useContext(NavigationContext);

  const scheduleFocus = useCallback(() => {
    if (!enabled) {
      return undefined;
    }
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, delayMs);
    return () => clearTimeout(timer);
  }, [delayMs, enabled, inputRef]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let cleanupTimer: (() => void) | undefined = scheduleFocus();

    if (!navigation?.addListener) {
      return () => {
        cleanupTimer?.();
      };
    }

    const unsubscribe = navigation.addListener('focus', () => {
      cleanupTimer?.();
      cleanupTimer = scheduleFocus();
    });

    return () => {
      cleanupTimer?.();
      unsubscribe();
    };
  }, [enabled, navigation, scheduleFocus]);
}
