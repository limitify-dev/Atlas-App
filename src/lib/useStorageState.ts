// src/lib/useStorageState.ts
import { useCallback, useEffect, useReducer } from 'react';
import * as SecureStore from 'expo-secure-store';

// Type for the return value: [ [isLoading, session], setter ]
type UseStorageStateReturn = [[boolean, string | null], (value: string | null) => void];

type State<T> = {
  loaded: boolean;
  value: T | null;
};

type Action<T> = { type: 'load'; value: T | null } | { type: 'reset' };

function reducer<T>(state: State<T>, action: Action<T>): State<T> {
  switch (action.type) {
    case 'load':
      return { loaded: true, value: action.value };
    case 'reset':
      return { loaded: false, value: null };
    default:
      return state;
  }
}

export function useStorageState(key: string): UseStorageStateReturn {
  const [state, dispatch] = useReducer(reducer<string>, {
    loaded: false,
    value: null,
  });

  useEffect(() => {
    if (typeof key !== 'string') return;

    let isMounted = true;

    SecureStore.getItemAsync(key)
      .then((value) => {
        if (isMounted) {
          dispatch({ type: 'load', value });
        }
      })
      .catch((err) => {
        console.error('SecureStore load error:', err);
        if (isMounted) {
          dispatch({ type: 'load', value: null });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [key]);

  const setValue = useCallback(
    (value: string | null) => {
      if (value == null) {
        SecureStore.deleteItemAsync(key).catch((err) =>
          console.error('SecureStore delete error:', err)
        );
      } else {
        SecureStore.setItemAsync(key, value).catch((err) =>
          console.error('SecureStore set error:', err)
        );
      }
      // Optimistically update UI immediately
      dispatch({ type: 'load', value });
    },
    [key]
  );

  return [[state.loaded === false, state.value], setValue];
}
