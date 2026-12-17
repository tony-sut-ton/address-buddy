# AddressBuddy

AddressBuddy is a shared address book for Tony and Emma, served at https://dedalusweb.com/addresses/. It is an Angular single-page app that lists, filters, sorts, prints, and edits addresses, and it keeps them on a small API behind the same sign-in as the rest of dedalusweb.com.

## Run, test, build

```sh
npm install
npm start                     # dev server at http://localhost:4200/
npx ng test --watch=false     # unit tests
npx ng build                  # production build, with base href /addresses/
```

This project's `.npmrc` points at the public npm registry, so installs do not need a CodeArtifact login.

## Signing in

Access to the app is enforced at the edge: CloudFront refuses to serve it unless the visitor has a valid session cookie, which the shared sign-in service sets. The app itself only shows who is signed in and offers log out, using two endpoints on the same origin:

- `GET /auth/me` returns `{ "email", "name", "pictureUrl", "apps" }` with status 200 when signed in. `apps` lists the apps the person may open; the address API treats anyone whose `apps` lacks `"addresses"` (or has no `apps` list) as not signed in. Any other result means the sign-in cannot be confirmed, and the app sends the browser to https://dedalusweb.com/.
- `/auth/logout` clears the session and redirects to https://dedalusweb.com/. The Log out button navigates the whole page to it.

`ng serve` has no sign-in service, so in dev mode the app uses a fake "Local Developer" user (`local.developer@example.com`). Production builds use the real `/auth/me` call.

## The address book screens

The screens load the whole book once and then filter, sort, and autocomplete tags in the browser, because a household's book is only a few hundred rows. Everything lives in `src/app/address-book/`: plain TypeScript files hold the rules (`address-filtering.ts`, `address-formatting.ts`, `address-draft.ts`, `tag-suggestions.ts`), and one folder per component holds the screens.

**Local development needs no cloud.** In dev mode the app swaps in `LocalStorageAddressRepository`, the same way it swaps in the fake user. It seeds fourteen made-up people the first time and saves every change to this browser's localStorage, so reloads keep your edits. To start over with the sample people, delete the `addressbuddy.addresses` key in the browser's dev tools.

**Production builds talk to the API** through `HttpAddressRepository`. The paths are absolute, because the app's base href is `/addresses/` and the API is not under it:

| Request | Answer |
| --- | --- |
| `GET /addresses/api/addresses` | `{ "addresses": [...] }` |
| `POST /addresses/api/addresses` | 201 with `{ "address" }` |
| `PUT /addresses/api/addresses/{id}` | `{ "address" }` |
| `DELETE /addresses/api/addresses/{id}` | 204 |

Every `POST` and `PUT` sends an `x-amz-content-sha256` header holding the SHA-256 of the exact request body, because CloudFront only signs a request with a body for the Lambda origin when the browser supplies that digest. A 401 sends the browser to https://dedalusweb.com/, a 400 with `invalid-address` details shows each message beside its field, and anything else shows a "Couldn't reach the server" banner with Try again.

**Printing** uses the browser's own print dialog. The page always contains a hidden two-column print sheet of whatever is on screen, and the print stylesheet hides everything else. Its heading and print date sit in the table head, which browsers repeat on every page. Check it with a real print preview at least two pages long, because the unit tests cannot see page breaks.

## How it is deployed

Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds, and copies the build to the `addresses/` prefix of the dedalusweb.com site bucket. It authenticates to AWS with a short-lived role that can write only to that prefix, so there are no stored AWS keys.

The role, bucket, and CloudFront routing are defined in [dedalus-web-infrastructure](https://github.com/tony-sut-ton/dedalus-web-infrastructure). The workflow reads three GitHub repository variables, whose values come from that repository's `terraform output`:

| Variable | Terraform output |
| --- | --- |
| `AWS_DEPLOY_ROLE_ARN` | `app_deploy_role_arns["addresses"]` |
| `SITE_BUCKET_NAME` | `bucket_name` |
| `CLOUDFRONT_DISTRIBUTION_ID` | `cloudfront_distribution_id` |
