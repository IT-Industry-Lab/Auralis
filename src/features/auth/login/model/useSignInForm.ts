import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useState,
  useTransition,
  type ChangeEvent,
  type FormEvent,
  type SyntheticEvent,
} from 'react';
import { ROUTES } from '@/shared/constants';
import { ACCESS_TOKEN_KEY, checkLoginSession } from '../../session/session';
import { useLogin } from '../api/login';
import { authApiBaseUrl } from '../api/requestLogin';
import { getLoginFieldError } from './validation';

const formErrors = {
  'unverified-email': 'Please verify your email before logging in.',
  'invalid-request': 'Check your email and password and try again.',
  unavailable: 'Sign-in is temporarily unavailable. Please try again later.',
  'network-error': 'Could not reach the sign-in service. Please try again.',
};

export function useSignInForm() {
  const router = useRouter();
  const [openingProfile, startTransition] = useTransition();
  const session = useQuery({
    queryKey: ['auth', 'sign-in-session'],
    queryFn: ({ signal }) => checkLoginSession(signal, authApiBaseUrl),
    retry: false,
    gcTime: 0,
    networkMode: 'always',
    refetchOnWindowFocus: false,
  });
  const { refetch } = session;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const { login, error, isPending, reset } = useLogin();
  const credentialsError = error?.code === 'invalid-credentials';
  const formError =
    error && error.code !== 'invalid-credentials' ? formErrors[error.code] : undefined;
  const redirectToProfile = session.isSuccess && !session.isFetching && session.data;

  useEffect(() => {
    if (redirectToProfile) router.replace(ROUTES.profile);
  }, [redirectToProfile, router]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === ACCESS_TOKEN_KEY || event.key === null) void refetch();
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [refetch]);

  function validateEmail(event: SyntheticEvent<HTMLInputElement>) {
    setEmailError(getLoginFieldError('email', event.currentTarget.validity));
  }

  function validatePassword(event: SyntheticEvent<HTMLInputElement>) {
    setPasswordError(getLoginFieldError('password', event.currentTarget.validity));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.querySelector<HTMLInputElement>('input:invalid')?.focus();
      return;
    }
    login({ email: email.trim(), password }, () => {
      setPassword('');
      startTransition(() => router.replace(ROUTES.profile));
    });
  }

  function changeEmail(event: ChangeEvent<HTMLInputElement>) {
    setEmail(event.currentTarget.value);
    setEmailError('');
    reset();
  }

  function changePassword(event: ChangeEvent<HTMLInputElement>) {
    setPassword(event.currentTarget.value);
    setPasswordError('');
    reset();
  }

  return {
    emailField: {
      value: email,
      error: emailError,
      onChange: changeEmail,
      onBlur: validateEmail,
      onInvalid: validateEmail,
    },
    passwordField: {
      value: password,
      error:
        passwordError ||
        (credentialsError ? 'The email or password are incorrect. Try again please' : undefined),
      onChange: changePassword,
      onBlur: validatePassword,
      onInvalid: validatePassword,
    },
    formError,
    isSubmitting: isPending,
    isOpeningProfile: openingProfile || redirectToProfile,
    isCheckingSession: session.isPending || session.isFetching,
    hasSessionError: session.isError,
    retrySession: () => void refetch(),
    handleSubmit,
  };
}
