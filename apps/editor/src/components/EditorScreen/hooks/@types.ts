import type { Dispatch, SetStateAction } from 'react';

import type { BookProject } from '@project/@types';

export type StateSetter<T> = Dispatch<SetStateAction<T>>;

export type SavedBookSnapshot = {
  project: BookProject;
  revision: number;
};
