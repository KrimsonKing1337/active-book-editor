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
  const listId = useId();
  const popupRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedOption = options.find((cur) => cur.value === value);

  const filteredOptions = options.filter((optionCur) => {
    const searchText = `${optionCur.label} ${optionCur.value}`.toLowerCase();
    const searchQuery = query.toLowerCase().trim();

    return searchText.includes(searchQuery);
  });

  const currentIndex = Math.min(activeIndex, filteredOptions.length - 1);
  const activeOption = filteredOptions[currentIndex];
  const getOptionId = (optionValue: string) => `${listId}-${encodeURIComponent(optionValue)}`;
  let activeOptionId: string | undefined;
  let inputValue = selectedOption?.label ?? '';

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
    const viewport = popup.getBoundingClientRect();
    const box = option?.getBoundingClientRect();

    if (box && box.bottom > viewport.bottom) {
      popup.scrollTop += box.bottom - viewport.bottom;
    } else if (box && box.top < viewport.top) {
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

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      event.stopPropagation();
      closeList();

      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveActiveOption(1);

      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveActiveOption(-1);

      return;
    }

    if (event.key === 'Enter' && isOpen && activeOption) {
      event.preventDefault();
      selectOption(activeOption.value);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      closeList();
    }
  };

  const handleFocus = () => {
    const selectedIndex = options.findIndex((option) => option.value === value);

    setQuery('');
    setActiveIndex(Math.max(0, selectedIndex));
    setIsOpen(true);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.target.value);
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
        type="search"
        maxLength={120}
        role="combobox"
        aria-autocomplete="list"
        aria-controls={controlsId}
        aria-activedescendant={activeOptionId}
        aria-expanded={isOpen}
        aria-label={placeholder}
        placeholder={placeholder}
        value={inputValue}
        autoComplete="off"

        onFocus={handleFocus}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
      />

      {isOpen && (
        <div ref={popupRef} className={styles.SearchOptions}>
          <div id={listId} role="listbox" aria-label={placeholder}>
            {filteredOptions.map(({ value: optionValue, label }, index) => {
              const handleOptionMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
                event.preventDefault();
              };

              return (
                <Button
                  key={optionValue}
                  id={getOptionId(optionValue)}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={value === optionValue}
                  data-active={index === currentIndex}

                  onMouseDown={handleOptionMouseDown}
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
