"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { FormState } from "./actions";

/**
 * Like useActionState for a <form>, but submits through onSubmit so React does
 * not clear the fields afterwards: after an error, everything typed is still there.
 */
export function useFormAction(action: (prev: FormState, form: FormData) => Promise<FormState>) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => dispatch(data));
  };
  return [state, onSubmit, pending] as const;
}
