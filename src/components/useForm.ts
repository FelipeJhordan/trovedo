import { router } from 'expo-router';
import { useRef, useState } from 'react';

import type { FieldErrors } from '../domain/types';

export function closeForm() {
  if (router.canGoBack()) router.back();
  else router.replace('/finance');
}

export function useForm<T extends object>(initial: () => T) {
  const [input, setInput] = useState<T>(initial);
  const [errors, setErrors] = useState<FieldErrors<T>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // o ref trava o segundo toque antes mesmo de a tela redesenhar
  const lock = useRef(false);

  function change(patch: Partial<T>) {
    setInput((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch) as (keyof T)[]) delete next[key];
      return next;
    });
  }

  // a ação devolve true quando a tela deve fechar
  async function run(action: () => Promise<boolean>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFailure(null);
    try {
      if (await action()) {
        closeForm();
        return;
      }
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Não foi possível salvar a alteração.');
    }
    lock.current = false;
    setBusy(false);
  }

  return { input, errors, setErrors, failure, busy, change, run };
}
