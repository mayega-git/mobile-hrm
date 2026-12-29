/** The medical registers themselves are the shared specs: only the web hrefs that differ are listed. */
export const DOCTOR_ROUTES: Record<string, string> = {
  '/dashboard': '/(doctor)',
  '/medical/report': '/(doctor)/report',
  '/medical/convocations': '/r/medical-convocations',
  '/medical/visits/new': '/r/medical',
  '/medical/certificates/new': '/r/medical-certificates',
};
