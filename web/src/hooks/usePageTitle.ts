import { useEffect } from 'react';

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title === 'SENSE' ? 'SENSE' : `${title} - SENSE`;
  }, [title]);
}
