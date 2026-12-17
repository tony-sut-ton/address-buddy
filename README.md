# AddressBuddy

AddressBuddy is an Angular single-page app served at https://dedalusweb.com/addresses/. Right now it is a single page that says "hello I'm Address Buddy"; it exists to prove the build-and-host pipeline.

## Run, test, build

```sh
npm install
npm start                     # dev server at http://localhost:4200/
npx ng test --watch=false     # unit tests
npx ng build                  # production build, with base href /addresses/
```

This project's `.npmrc` points at the public npm registry, so installs do not need a CodeArtifact login.

## How it is deployed

Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds, and copies the build to the `addresses/` prefix of the dedalusweb.com site bucket. It authenticates to AWS with a short-lived role that can write only to that prefix, so there are no stored AWS keys.

The role, bucket, and CloudFront routing are defined in [dedalus-web-infrastructure](https://github.com/tony-sut-ton/dedalus-web-infrastructure). The workflow reads three GitHub repository variables, whose values come from that repository's `terraform output`:

| Variable | Terraform output |
| --- | --- |
| `AWS_DEPLOY_ROLE_ARN` | `app_deploy_role_arns["addresses"]` |
| `SITE_BUCKET_NAME` | `bucket_name` |
| `CLOUDFRONT_DISTRIBUTION_ID` | `cloudfront_distribution_id` |
