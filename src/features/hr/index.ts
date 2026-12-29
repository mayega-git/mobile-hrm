import type { ResourceSpec } from '@/shared/resource/types';

import { ACTIVITY } from './activity';
import { ANALYTICS } from './analytics';
import { PEOPLE } from './people';
import { TALENT } from './talent';

export const HR_RESOURCES: ResourceSpec[] = [...ANALYTICS, ...PEOPLE, ...TALENT, ...ACTIVITY];
/** Web href to mobile route. The default is the generic resource named after the href. */
export const HR_ROUTES: Record<string, string> = {
  '/recruitment/onboarding': '/r/onboarding',
};
