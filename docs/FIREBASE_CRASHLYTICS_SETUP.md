# Firebase Crashlytics setup for Error to PR

এই ফাইলটা দেখে তুমি প্রতিটা Firebase app এই local dashboard-এ add করবে। App-level তথ্য UI থেকে add হবে, আর machine-level secret/config `.env.local`-এ থাকবে।

## 1. Local env

`.env.local` already তৈরি করা আছে:

```bash
ERROR_TO_PR_DRY_RUN=true
ERROR_TO_PR_POLL_SECONDS=300
ERROR_TO_PR_MAX_ISSUES_PER_RUN=1
CODEX_COMMAND_TEMPLATE=codex exec --full-auto "{{promptFile}}"
CLAUDE_COMMAND_TEMPLATE=claude -p "$(cat {{promptFile}})"
GITHUB_REMOTE=origin
```

Dry run off করার আগে:

```bash
ERROR_TO_PR_DRY_RUN=false
```

Google auth-এর জন্য সবচেয়ে সহজ local setup:

```bash
gcloud auth application-default login
gcloud config set project YOUR_FIREBASE_PROJECT_ID
bq ls YOUR_FIREBASE_PROJECT_ID:firebase_crashlytics
```

Service account ব্যবহার করলে `.env.local`-এ দাও:

```bash
GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json
```

## 2. Firebase থেকে কী কী নিতে হবে

Dashboard-এর `Add App` form-এ প্রতিটা app-এর জন্য এই fieldগুলো বসাবে:

| Dashboard field | কোথা থেকে পাবে | Example |
| --- | --- | --- |
| App name | তোমার নিজের readable নাম | `Customer iOS` |
| Crash source | production automation হলে `bigquery` | `bigquery` |
| Firebase project ID | Firebase Console > Project settings > General > Project ID | `my-prod-app` |
| Firebase app ID | Project settings > General > Your apps > app config / app details | `1:123:web:abc` |
| BigQuery table | BigQuery Console > project > `firebase_crashlytics` dataset > app table | `my-prod-app.firebase_crashlytics.com_company_app_IOS` |
| Repo path | তোমার local machine-এর repo path | `/Users/you/Projects/customer-ios` |
| Repo owner | GitHub owner/org | `my-org` |
| Repo name | GitHub repo name | `customer-ios` |
| Base branch | যেখান থেকে branch কাটবে | `main` |
| Provider | `codex` অথবা `claude` | `codex` |
| Test command | repo-native test command | `npm test` / `xcodebuild ...` |

## 3. Project ID কোথায়

Firebase Console খুলে:

1. Project select করো.
2. Gear icon / Settings এ যাও.
3. `Project settings` > `General` tab.
4. Top pane-এ `Project ID` দেখাবে.

Firebase-এর official docs অনুযায়ী Project ID `Project settings > General` tab-এ পাওয়া যায়, এবং `firebase projects:list` দিয়েও দেখা যায়.

## 4. Firebase app ID কোথায়

Firebase Console খুলে:

1. `Project settings` > `General`.
2. নিচে `Your apps` card.
3. যে iOS/Android app add করতে চাও সেটা select করো.
4. app config file/object area থেকে app details দেখো.

iOS হলে config file `GoogleService-Info.plist`; Android হলে `google-services.json`; Web হলে Firebase config object. এই app details-ই dashboard-এর `Firebase app ID` field-এর source.

## 5. Crashlytics BigQuery export enable করা

Firebase Console খুলে:

1. `Project settings` > `Integrations`.
2. BigQuery card-এ `Link` চাপো.
3. Crashlytics export enable করো.
4. যে apps export করতে চাও সেগুলো selected আছে কিনা check করো.
5. Near realtime চাইলে streaming export enable করো.

Important timing:

- Initial batch export আসতে Firebase docs অনুযায়ী up to 48 hours লাগতে পারে.
- Daily batch sync দিনে একবার হয়.
- Streaming export Blaze plan ছাড়া available নাও হতে পারে.

## 6. BigQuery table path কীভাবে বানাবে

Firebase Crashlytics BigQuery export dataset-এর নাম:

```text
firebase_crashlytics
```

Table naming:

```text
<app_identifier_with_dots_replaced_by_underscores>_<PLATFORM>
```

Examples:

```text
my-prod-app.firebase_crashlytics.com_company_customer_IOS
my-prod-app.firebase_crashlytics.com_company_driver_ANDROID
my-prod-app.firebase_crashlytics.com_company_customer_IOS_REALTIME
```

Dashboard-এর `BigQuery table` field-এ full table path দাও:

```text
<gcp-project-id>.firebase_crashlytics.<table_name>
```

## 7. REST mode কখন ব্যবহার করবে

`rest` mode শুধু known issue name থাকলে useful. Firebase Crashlytics REST API issue `get`, `patch`, notes, events, reports ইত্যাদি দেয়, কিন্তু broad “সব issue list করো” endpoint নেই। তাই automatic incoming queue-এর জন্য `bigquery` mode ব্যবহার করাই ঠিক।

REST known issue name format:

```text
projects/<PROJECT_ID_OR_NUMBER>/apps/<FIREBASE_APP_ID>/issues/<ISSUE_ID>
```

## 8. GitHub prerequisites

প্রতিটা target repo-তে local machine থেকে এগুলো কাজ করা লাগবে:

```bash
gh auth status
git fetch origin main
git status
```

Worker যা করবে:

1. base branch pull করবে.
2. `error-to-pr/<issue-id>` branch বানাবে.
3. Codex/Claude command template চালাবে.
4. test command থাকলে চালাবে.
5. commit, push, PR create করবে.

## 9. Run commands

Dashboard + worker একসাথে:

```bash
npm run local
```

শুধু dashboard:

```bash
npm run dev
```

শুধু worker:

```bash
npm run worker
```

## 10. Official references

- Firebase project ID: https://firebase.google.com/docs/projects/learn-more
- Firebase app config/app details: https://support.google.com/firebase/answer/7015592
- Crashlytics BigQuery export: https://firebase.google.com/docs/crashlytics/bigquery-export
- Crashlytics BigQuery schema/table naming: https://firebase.google.com/docs/crashlytics/bigquery-dataset-schema
- Crashlytics REST API: https://firebase.google.com/docs/reference/crashlytics/rest
