import type {
  ChangeEvent,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
} from 'react';

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { TextInput, Button } from '../../../EffectControls';

import styles from '../../StyleEditor.module.scss';

export type SearchSelectOption = {
  value: string;
  label: string;
};

type SearchSelectProps = {
  value: string;
  options: SearchSelectOption[];
  placeholder: string;
  onChange: (value: string) => void;
};

export const SearchSelect = ({
  value,
  options,
  placeholder,
  onChange,
}: SearchSelectProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const popupRef = useRef<HTMLDivElement>(null);

  const listId = useId();

  const selectedOption = options.find((optionCur) => {
    return optionCur.value === value;
  });

  const searchQuery = query.toLowerCase().trim();

  const filteredOptions = options.filter((optionCur) => {
    const searchText = `${optionCur.label} ${optionCur.value}`.toLowerCase();

    return searchText.includes(searchQuery);
  });

  const currentIndex = Math.min(activeIndex, filteredOptions.length - 1);
  const activeOption = filteredOptions[currentIndex];

  let activeOptionId: string | undefined;
  let inputValue = selectedOption?.label ?? '';

  const getOptionId = (optionValue: string) => {
    const encodedOptionValue = encodeURIComponent(optionValue);

    return `${listId}-${encodedOptionValue}`;
  };

  if (isOpen) {
    inputValue = query;

    if (activeOption) {
      activeOptionId = getOptionId(activeOption.value);
    }
  }

  useLayoutEffect(() => {
    const popup = popupRef.current;

    if (!popup || !activeOptionId) {
      return;
    }

    const option = document.getElementById(activeOptionId);

    if (!option) {
      return;
    }

    const viewport = popup.getBoundingClientRect();
    const box = option.getBoundingClientRect();

    if (box.bottom > viewport.bottom) {
      popup.scrollTop += box.bottom - viewport.bottom;
    } else if (box.top < viewport.top) {
      popup.scrollTop += box.top - viewport.top;
    }
  }, [activeOptionId]);

  const closeList = () => {
    setIsOpen(false);
    setQuery('');
    setActiveIndex(0);
  };

  const selectOption = (nextValue: string) => {
    onChange(nextValue);

    closeList();
  };

  const moveActiveOption = (direction: 1 | -1) => {
    let nextIndex = 0;
    const count = filteredOptions.length;

    if (count > 0) {
      if (isOpen) {
        nextIndex = (currentIndex + direction + count) % count;
      } else if (direction === -1) {
        nextIndex = count - 1;
      }
    }

    setActiveIndex(nextIndex);
    setIsOpen(true);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();

      closeList();

      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();

      moveActiveOption(1);

      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();

      moveActiveOption(-1);

      return;
    }

    if (e.key !== 'Enter' || !isOpen || !activeOption) {
      return;
    }

    e.preventDefault();

    selectOption(activeOption.value);
  };

  const handleBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      closeList();
    }
  };

  const handleFocus = () => {
    const selectedIndex = options.findIndex((optionCur) => {
      return optionCur.value === value;
    });

    const newActiveIndex = Math.max(0, selectedIndex);

    setQuery('');
    setActiveIndex(newActiveIndex);

    setIsOpen(true);
  };

  const handleClick = () => {
    if (!isOpen) {
      handleFocus();
    }
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setActiveIndex(0);

    setIsOpen(true);
  };

  let controlsId: string | undefined;

  if (isOpen) {
    controlsId = listId;
  }

  return (
    <div className={styles.SearchSelect} onBlur={handleBlur}>
      <TextInput
        role="combobox"
        type="search"
        maxLength={120}
        value={inputValue}
        placeholder={placeholder}
        autoComplete="off"
        aria-autocomplete="list"
        aria-controls={controlsId}
        aria-activedescendant={activeOptionId}
        aria-expanded={isOpen}
        aria-label={placeholder}

        onFocus={handleFocus}
        onClick={handleClick}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
      />

      {isOpen && (
        <div ref={popupRef} className={styles.SearchOptions}>
          <div id={listId} role="listbox" aria-label={placeholder}>
            {filteredOptions.map(({ value: optionValue, label }, index) => {
              const handleMouseDown = (e: MouseEvent<HTMLButtonElement>) => {
                e.preventDefault();
              };

              const id = getOptionId(optionValue);

              const isSelected = value === optionValue;
              const isActive = index === currentIndex;

              return (
                <Button
                  key={optionValue}
                  id={id}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={isSelected}
                  data-active={isActive}

                  onMouseDown={handleMouseDown}
                  onClick={() => selectOption(optionValue)}
                >
                  {label}
                </Button>
              );
            })}
          </div>

          {filteredOptions.length === 0 && (
            <span className={styles.EmptyOptions} role="status">
              Ничего не найдено
            </span>
          )}
        </div>
      )}
    </div>
  );
};
