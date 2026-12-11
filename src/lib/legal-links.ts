const LANDING_URL = (process.env.NEXT_PUBLIC_LANDING_URL || "https://rewaaedu.com").replace(
  /\/+$/,
  "",
);

export const PRIVACY_POLICY_URL = `${LANDING_URL}/privacy-policy`;
export const TERMS_URL = `${LANDING_URL}/terms`;
