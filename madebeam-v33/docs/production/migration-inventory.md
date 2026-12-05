# Current CRM migration inventory

Source: `qa/integration-v35.sqlite`. Nothing has been imported to production.

20 companies; 20 people. Every record requires review before final migration. No legacy CRM records will be merged.

| Company | Domain | People | Record ID |
|---|---|---|---|
| Microsoft | microsoft.com | 1 | a_import_1793529838559_0 |
| Google | google.com | 1 | a_import_1793529838559_1 |
| Retool | retool.com | 1 | a_import_1793529838559_2 |
| PayPal | paypal.com | 1 | a_import_1793529838559_3 |
| Pinterest | pinterest.com | 1 | a_import_1793529838559_4 |
| Stripe | stripe.com | 1 | a_import_1793529838559_5 |
| Shopify | shopify.com | 1 | a_import_1793529838559_6 |
| Salesforce | salesforce.com | 1 | a_import_1793529838560_7 |
| Adobe | adobe.com | 1 | a_import_1793529838560_8 |
| Figma | figma.com | 1 | a_import_1793529838560_9 |
| Notion | notion.so | 1 | a_import_1793529838560_10 |
| Atlassian | atlassian.com | 1 | a_import_1793529838560_11 |
| HubSpot | hubspot.com | 1 | a_import_1793529838560_12 |
| Slack | slack.com | 1 | a_import_1793529838560_13 |
| Datadog | datadoghq.com | 1 | a_import_1793529838560_14 |
| Snowflake | snowflake.com | 1 | a_import_1793529838560_15 |
| Vercel | vercel.com | 1 | a_import_1793529838560_16 |
| Linear | linear.app | 1 | a_import_1793529838560_17 |
| Intercom | intercom.com | 1 | a_import_1793529838560_18 |
| Twilio | twilio.com | 1 | a_import_1793529838560_19 |

Unresolved historic batch entries: 6. Preserve as unavailable history; do not attach replacements.

QA databases, synthetic credentials, migration test fixtures, provider configuration and source-code artifacts are excluded. No real/QA classification is inferred solely from a company name. The approved record-ID allowlist and fresh source fingerprint are required by the production import.

## Approved data decision

The operator explicitly chose **exclude all 20 as test data; start clean**. No local prospect records, test calls, or previous QA batches will be imported. Preserve the local database and legacy hosted tables for recovery, but initialize the new production namespaces empty. This supersedes the pending per-record review above.
