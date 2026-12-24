import { useEffect, useState } from 'react';

export function useDebouncedSearch(value: string) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), value ? 160 : 0);
    return () => clearTimeout(timer);
  }, [value]);
  return value ? settled : '';
}
