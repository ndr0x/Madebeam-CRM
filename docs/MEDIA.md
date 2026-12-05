# Account icons and contact photos

Account website fields normalize the value to a public HTTPS origin. Beam stores the website, a domain-specific Google favicon URL, the source label and an update timestamp in the account record. Favicons appear in Accounts, People, contact panels, calling queues and other account references. Existing contacts still group into accounts even before a website is added.

Contact LinkedIn fields accept person profiles under linkedin.com/in/. Tracking parameters are removed. Saving a new URL automatically attempts a public photo lookup through the free Microlink metadata endpoint. The response is accepted only when it identifies a LinkedIn-hosted profile image; generic brand artwork is rejected. Beam stores the resulting image URL, LinkedIn source URL, source type, lookup state and capture timestamp.

The lookup does not sign into LinkedIn, use LinkedIn cookies, or claim access to private profiles. Private/blocked profiles, provider limits and unavailable images retain initials. The form and contact panel offer a retry and a manual image URL or upload. Changing the LinkedIn identity clears its previous automatic photo. A manual photo takes precedence. Uploads accept PNG/JPEG/WebP under 5 MB and are resized to a 160px WebP stored in the browser workspace.

The website domain is sent to Google's favicon service. The canonical public LinkedIn URL is sent to Microlink; it receives no CRM email, notes, phone number or calling credentials. Both image types are loaded without a referrer. Lookup URLs and account media are preserved in JSON backups. Website, LinkedIn URL and Photo URL columns are supported in CSV import/export. Account records remain browser-local along with the rest of the CRM.

Microlink's anonymous free endpoint has a daily quota and cannot guarantee a photo for every profile. The app uses no paid API key or proxy upgrade. A live public-profile check returned and displayed the expected LinkedIn-hosted profile photo during this revision's QA. It is a best-effort capture feature, not a universal LinkedIn enrichment integration.

References: [Microlink metadata](https://microlink.io/docs/guides/metadata), [current free plan](https://microlink.io/pricing), [LinkedIn API permissions](https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access).
