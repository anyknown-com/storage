update "account" set "accessToken" = null, "refreshToken" = null, "idToken" = null;

delete from "verification" where "identifier" like 'sign-in-otp-%' or "identifier" like 'one-time-token:%';
