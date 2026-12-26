'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { getAccessToken, useGetMeQuery } from '@/features/auth';
import {
  calculateAge,
  profileSettingsKey,
  publicProfileKey,
  profileValidation,
  updateProfileSettings,
  useCitiesQuery,
  useCountriesQuery,
  useProfileSettingsQuery,
  type ProfileSettings as Values,
} from '@/entities/profile';
import { ROUTES } from '@/shared/constants';
import { Button } from '@/shared/ui/Button';
import { DatePicker } from '@/shared/ui/DatePicker';
import { Input } from '@/shared/ui/Input';
import { TextArea } from '@/shared/ui/TextArea';
import { ProfileAvatar } from '@/features/profile-avatar';
import { LocationCombobox } from './LocationCombobox';
import styles from './ProfileSettings.module.css';

const emptyValues: Values = {
  username: '',
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  countryId: '',
  cityId: '',
  countryName: '',
  cityName: '',
  aboutMe: '',
};
const draftKey = (userId: string) => `auralis.profile.draft.${userId}`;

function dateFromValue(value: string) {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
}

function dateToValue(date: Date | null) {
  return date
    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    : '';
}

export function ProfileSettings({ userId }: { userId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useGetMeQuery();
  const user = session.data;
  const isOwner = session.isSuccess && Boolean(user && user.id === userId);
  const profile = useProfileSettingsQuery(userId, isOwner);
  const [countrySearch, setCountrySearch] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const countries = useCountriesQuery(countrySearch);
  const [ageError, setAgeError] = useState(false);
  const loadedFor = useRef<string | null>(null);
  const [saveError, setSaveError] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ mode: 'onTouched', defaultValues: emptyValues });
  const countryId = useWatch({ control, name: 'countryId' });
  const countryName = useWatch({ control, name: 'countryName' });
  const cityName = useWatch({ control, name: 'cityName' });
  const cities = useCitiesQuery(countryId, citySearch);

  useEffect(() => {
    if (!session.isSuccess) return;
    if (!user || user.id !== userId) {
      router.replace(user ? ROUTES.profileById(userId) : ROUTES.signIn);
      return;
    }
    if (!profile.data) return;
    if (loadedFor.current === userId) return;
    let draft: Values | null = null;
    try {
      draft = JSON.parse(sessionStorage.getItem(draftKey(userId)) ?? 'null') as Values | null;
      sessionStorage.removeItem(draftKey(userId));
    } catch {
      draft = null;
    }
    reset(draft ?? profile.data);
    setAgeError(Boolean(draft));
    loadedFor.current = userId;
  }, [session.isSuccess, user, userId, reset, router, profile.data]);

  async function onSubmit(values: Values) {
    setAgeError(false);
    setSaveError(null);
    setSaved(false);
    const birthday = dateFromValue(values.dateOfBirth);
    if (birthday && calculateAge(birthday) < 13) {
      try {
        sessionStorage.setItem(draftKey(userId), JSON.stringify(values));
      } catch {
        // Keep the current form values even when browser storage is unavailable.
      }
      setAgeError(true);
      return;
    }
    try {
      const updated = await updateProfileSettings(values, getAccessToken());
      reset(updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: profileSettingsKey(userId) }),
        queryClient.invalidateQueries({ queryKey: publicProfileKey(userId) }),
      ]);
      setSaved(true);
    } catch (error) {
      setSaveError(
        typeof error === 'object' &&
          error !== null &&
          'status' in error &&
          typeof error.status === 'number'
          ? error.status
          : 0
      );
    }
  }

  if (session.isPending) return <p role="status">Loading profile settings…</p>;
  if (session.isError)
    return (
      <Button onClick={() => void session.refetch()}>
        Could not load profile settings. Try again
      </Button>
    );
  if (!user || user.id !== userId) return null;
  if (profile.isPending) return <p role="status">Loading profile settings…</p>;
  if (profile.isError)
    return (
      <Button onClick={() => void profile.refetch()}>
        Could not load profile settings. Try again
      </Button>
    );

  return (
    <section className={styles.settings}>
      <nav className={styles.tabs} aria-label="Profile settings">
        <span aria-current="page">General Information</span>
        <span>Devices</span>
        <span>Account Management</span>
        <span>My payments</span>
      </nav>
      <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.avatarColumn}>
          <ProfileAvatar
            avatarUrl={user.avatarUrl}
            onChanged={async () => {
              await Promise.all([
                session.refetch(),
                queryClient.invalidateQueries({ queryKey: publicProfileKey(userId) }),
              ]);
            }}
          />
        </div>
        <div className={styles.fields}>
          <Controller
            name="username"
            control={control}
            rules={profileValidation.username}
            render={({ field }) => (
              <Input
                {...field}
                label="Username"
                required
                error={errors.username?.message}
                fullWidth
              />
            )}
          />
          <Controller
            name="firstName"
            control={control}
            rules={profileValidation.firstName}
            render={({ field }) => (
              <Input
                {...field}
                label="First Name"
                required
                error={errors.firstName?.message}
                fullWidth
              />
            )}
          />
          <Controller
            name="lastName"
            control={control}
            rules={profileValidation.lastName}
            render={({ field }) => (
              <Input
                {...field}
                label="Last Name"
                required
                error={errors.lastName?.message}
                fullWidth
              />
            )}
          />
          <Controller
            name="dateOfBirth"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="Date of birth"
                value={dateFromValue(field.value)}
                onChange={(date) => field.onChange(dateToValue(date))}
                readOnly
                maxDate={new Date()}
                error={
                  ageError && (
                    <>
                      A user under 13 cannot create a profile.{' '}
                      <Link
                        href={`${ROUTES.privacyPolicy}?profileSettingsUserId=${encodeURIComponent(userId)}`}
                      >
                        Privacy Policy
                      </Link>
                    </>
                  )
                }
              />
            )}
          />
          <div className={styles.location}>
            <LocationCombobox
              label="Select your country"
              placeholder="Country"
              selectedName={countryName}
              options={countries.data ?? []}
              loading={countries.isFetching}
              error={countries.isError}
              onSearch={setCountrySearch}
              onSelect={(country) => {
                setValue('countryId', String(country.id));
                setValue('countryName', country.name);
                setValue('cityId', '');
                setValue('cityName', '');
                setCitySearch('');
              }}
            />
            <LocationCombobox
              label="Select your city"
              placeholder="City"
              selectedName={cityName}
              options={cities.data ?? []}
              disabled={!countryId}
              loading={Boolean(countryId) && cities.isFetching}
              error={cities.isError}
              onSearch={setCitySearch}
              onSelect={(city) => {
                setValue('cityId', String(city.id));
                setValue('cityName', city.name);
              }}
            />
          </div>
          <Controller
            name="aboutMe"
            control={control}
            rules={profileValidation.aboutMe}
            render={({ field }) => (
              <TextArea
                {...field}
                label="About Me"
                placeholder="Text-area"
                error={errors.aboutMe?.message}
                maxLength={200}
                rows={3}
              />
            )}
          />
        </div>
        <div className={styles.footer}>
          {saveError !== null && (
            <p className={styles.notice} role="alert">
              {saveError === 409
                ? 'This username is already taken.'
                : saveError === 400
                  ? 'Profile details are invalid. Please check the fields and try again.'
                  : 'Could not save your settings. Please try again.'}
            </p>
          )}
          {saved && (
            <p className={styles.success} role="status">
              Your settings are saved!
            </p>
          )}
          <Button type="submit" disabled={isSubmitting}>
            Save Changes
          </Button>
        </div>
      </form>
    </section>
  );
}
