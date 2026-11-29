import type React from 'react';
import type {ObjectProps} from '../kit';
import {REGISTRY} from './registry';
import {PENDING} from '../objects_pending/registry';

type Comp = React.FC<ObjectProps>;

/** name + design ("v2") → component. Unknown design → first design. Unknown name → null. */
export const resolveObject = (name: string, design?: string, pending = false): Comp | null => {
  const table = (pending ? PENDING : REGISTRY) as Record<string, Record<string, Comp>>;
  const designs = table[name] ?? (pending ? undefined : (PENDING as Record<string, Record<string, Comp>>)[name]);
  if (!designs) return null;
  return designs[design ?? ''] ?? Object.values(designs)[0] ?? null;
};
