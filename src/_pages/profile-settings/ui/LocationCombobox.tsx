'use client';

import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import type { Location } from '@/entities/profile';
import styles from './LocationCombobox.module.css';

type LocationComboboxProps = {
  label: string;
  placeholder: string;
  selectedName: string;
  options: readonly Location[];
  disabled?: boolean;
  loading?: boolean;
  error?: boolean;
  onSearch: (value: string) => void;
  onSelect: (location: Location) => void;
};

export function LocationCombobox({
  label,
  placeholder,
  selectedName,
  options,
  disabled = false,
  loading = false,
  error = false,
  onSearch,
  onSelect,
}: LocationComboboxProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    setValue(selectedName);
  }, [selectedName]);

  useEffect(() => {
    const timer = window.setTimeout(() => onSearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search, onSearch]);

  function choose(option: Location) {
    setValue(option.name);
    setSearch('');
    setOpen(false);
    setActiveIndex(-1);
    onSelect(option);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setOpen(false);
      setSearch('');
      return;
    }
    if (event.key === 'ArrowDown' && options.length) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (index + 1) % options.length);
    }
    if (event.key === 'ArrowUp' && options.length) {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (index <= 0 ? options.length - 1 : index - 1));
    }
    if (event.key === 'Enter' && open && activeIndex >= 0 && options[activeIndex]) {
      event.preventDefault();
      choose(options[activeIndex]);
    }
  }

  const shownValue = open ? value : selectedName || value;

  return (
    <div className={styles.root}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.control}>
        <input
          id={id}
          className={styles.input}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-options`}
          aria-activedescendant={activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={shownValue}
          disabled={disabled}
          onFocus={() => {
            setValue('');
            setSearch('');
            setActiveIndex(-1);
            setOpen(true);
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onChange={(event) => {
            setValue(event.target.value);
            setSearch(event.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
        />
        <button
          className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}
          type="button"
          aria-label={open ? `Close ${label.toLowerCase()} list` : `Open ${label.toLowerCase()} list`}
          aria-expanded={open}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setOpen((isOpen) => !isOpen)}
        />
        {open && (
          <div className={styles.options} id={`${id}-options`} role="listbox" aria-label={label}>
            {loading ? (
              <p className={styles.message} role="status">
                Searching…
              </p>
            ) : error ? (
              <p className={styles.message} role="alert">
                Could not load suggestions.
              </p>
            ) : options.length ? (
              options.map((option, index) => (
                <button
                  className={styles.option}
                  id={`${id}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  key={option.id}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                >
                  {option.name}
                </button>
              ))
            ) : (
              <p className={styles.message}>No matches found.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
