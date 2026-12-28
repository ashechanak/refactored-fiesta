# Aptilore public social links and optional sign-up

For the domain switch see [LAUNCH.md](LAUNCH.md). The callback addresses below describe the original service origin.

## Public links

Sign in with **Educator login**, then open **Settings → Institute profile → Academy social links**. Save official Facebook, WhatsApp, Instagram and YouTube HTTPS links. Each nonempty link appears in the homepage contact section and the public footer. Clear and save a field to remove it. A public WhatsApp channel link can be used instead of a personal chat link. A direct chat URL can reveal the underlying phone number.

The two former phone links have been removed. The dedicated contact page, admission welcome, admissions office panel, demo and callback pages still use the separate academy contact setting.

## Optional application sign-up

The ordinary application works independently. Both social sign-up providers default to off. Each provider has a separate switch. Enabling one requires a provider application and the exact HTTPS callback registered for this site.

| Provider | Redirect URI |
| --- | --- |
| Google | `https://refactored-fiesta-production-74e294ab.up.railway.app/api/public/signup/google/callback` |
| Facebook | `https://refactored-fiesta-production-74e294ab.up.railway.app/api/public/signup/facebook/callback` |

1. Use an academy-controlled account to configure a [Google web application](https://developers.google.com/identity/protocols/oauth2/web-server) or [Facebook Login](https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow/). Set the exact redirect URI, approved website, privacy and user-data deletion information and complete the provider's applicable review. Test using designated provider test users first.
2. Set the appropriate variables privately in Railway on the existing service. Keep the secret in the service's secret settings and out of screenshots, chat, source code and Git. Use test credentials in a separate test environment.
3. Enable a provider only after setup by setting its switch to `1`. Redeploy that service. Check the admission page in a private browser. To disable it again, set the switch to `0` and redeploy.

| Provider | Client ID | Secret | Switch |
| --- | --- | --- | --- |
| Google | `VEDZORA_GOOGLE_CLIENT_ID` | `VEDZORA_GOOGLE_CLIENT_SECRET` | `VEDZORA_GOOGLE_SIGNUP_ENABLED` |
| Facebook | `VEDZORA_FACEBOOK_CLIENT_ID` (App ID) | `VEDZORA_FACEBOOK_CLIENT_SECRET` (App Secret) | `VEDZORA_FACEBOOK_SIGNUP_ENABLED` |

## How it works

Before entering application details, a student or parent can select a provider, authorise basic profile access and return to the application. Signing up does not submit the form. Class, school, parent details and consent remain required. On submission the academy issues a private reference and ends the short-lived connection. Returning with the same provider account allows the applicant to see their latest application stage. The private reference still works separately.

Students still require academy review, approval and a separately provisioned portal login. Matching email addresses do not grant access. Provider sign-up cannot sign in as a student, parent, educator or administrator.

The basic profile name is held temporarily in memory for display. The application stores a provider name and a hash of the provider subject scoped to the institute and provider app. Provider tokens are neither persisted nor sent to the browser. Single-use state expires after ten minutes. An unsubmitted connection expires after twenty minutes or a service restart. A change of provider client ID changes the identity namespace. Keep the original client ID for returning applicants.

The integration tests use synthetic accounts and simulated provider responses. Before enabling public access, test the actual provider redirects, denial, return, sign-out, consent and application tracking with approved test users.
