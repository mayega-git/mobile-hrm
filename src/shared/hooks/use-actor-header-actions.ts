import React from 'react';

import { HeaderTools } from '@/shared/ui/HeaderTools';

/** The web top bar, identical on every page. Spaces and sign-out sit in « Plus », like the web sidebar. */
export function useActorHeaderActions() {
  return { rightAction: React.createElement(HeaderTools) };
}
