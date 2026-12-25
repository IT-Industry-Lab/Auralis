import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, type FormEvent } from 'react';
import { useController, useForm } from 'react-hook-form';
import { ROUTES } from '@/shared/constants';
import { AUTH_API_BASE_URL } from '../../session/apiBaseUrl';
import {
  type NewPasswordFields,
  requestResetPassword,
  ResetPasswordError,
} from '../api/requestResetPassword';

export function useResetToken() {
  const tokens = useSearchParams().getAll('token');
  return tokens.length === 1 ? tokens[0].trim() : '';
}

export const passwordHint = 'Your password must be between 8 and 20 characters';

export function useCreateNewPassword(token: string) {
  const router = useRouter();
  const activeRequest = useRef<AbortController | null>(null);
  const {
    control,
    handleSubmit,
    getValues,
    reset,
    formState: { isValid },
  } = useForm<NewPasswordFields>({
    mode: 'onTouched',
    defaultValues: { newPassword: '', confirmPassword: '' },
  });
  const password = useController({
    name: 'newPassword',
    control,
    rules: {
      required: 'Password is required',
      minLength: { value: 8, message: passwordHint },
      maxLength: { value: 20, message: passwordHint },
      deps: 'confirmPassword',
    },
  });
  const confirmation = useController({
    name: 'confirmPassword',
    control,
    rules: {
      required: 'Password confirmation is required',
      validate: (value, values) => value === values.newPassword || 'The passwords must match',
    },
  });

  const mutation = useMutation<void, ResetPasswordError, AbortSignal>({
    // Keep credentials out of the mutation variables and query keys.
    mutationFn: (signal) => requestResetPassword(token, getValues(), AUTH_API_BASE_URL, signal),
    retry: false,
    gcTime: 0,
    networkMode: 'always',
    onSuccess: (_, signal) => {
      if (!signal.aborted) reset();
    },
    onSettled: () => {
      activeRequest.current = null;
    },
  });

  useEffect(() => () => activeRequest.current?.abort(), []);

  const busy = mutation.isPending || mutation.isSuccess;
  function submit(event: FormEvent<HTMLFormElement>) {
    return handleSubmit(() => {
      if (busy || activeRequest.current) return;
      activeRequest.current = new AbortController();
      mutation.mutate(activeRequest.current.signal);
    })(event);
  }

  return {
    password: { ...password.field, error: password.fieldState.error?.message },
    confirmation: { ...confirmation.field, error: confirmation.fieldState.error?.message },
    busy,
    isPending: mutation.isPending,
    canSubmit: isValid && !busy,
    isSuccess: mutation.isSuccess,
    goToSignIn: () => router.replace(ROUTES.signIn),
    submit,
    error: mutation.error?.code,
    clearError: mutation.reset,
  };
}
