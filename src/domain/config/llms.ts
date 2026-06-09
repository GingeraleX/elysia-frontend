import { CONTACT_URL, REPO_URL, SITE_NAME, SITE_URL } from "@/domain/config/site";
import { DEFAULT_LOCALE } from "@/lib/i18n/locales";
import { canonicalUrl } from "@/lib/i18n/paths";

/**
 * The two documents the site publishes for language models: /llms.txt and
 * /llms-full.txt, served by app/llms.txt/route.ts and app/llms-full.txt/route.ts.
 *
 * They were static files in public/ until the product name stopped being a
 * literal. Both documents introduce the product by name, and that name is
 * SITE_NAME — DEFAULT_BRAND_NAME from the monorepo .env, the same value the
 * <title>, the JSON-LD and every {brand} in the locale files resolve to. A
 * white-label build that handed an assistant a text file naming someone else's
 * product would fail with exactly the readers it was written for.
 *
 * The absolute URLs come from SITE_URL for the same reason: they are the
 * addresses the canonical tag, the sitemap and the hreflang cluster already
 * publish, so a deployment on another domain cannot send a crawler to a site
 * that is not its own.
 *
 * One "Elysia" survives on purpose, in llms-full.txt's deployment section: "a
 * Bun/Elysia TypeScript backend" names the web framework the backend is built
 * on, not the product. Branding it would state something false about the stack.
 *
 * The copy itself is authored prose rather than strings pulled from the locale
 * bundles. It says things no page says — the Oracle figures are invented sample
 * data, /app is not a document, there is no pricing page — and being blunt
 * about what the site does not contain is the point of the format. Editing the
 * copy means editing this file.
 */

/**
 * When the prose below last changed, carried by both documents.
 *
 * Deliberately not the build date the way sitemap.ts uses it: these files are
 * written by hand, so "last updated" is a claim about the copy and it becomes
 * false the moment a redeploy rewrites it without an edit. Bump it with the
 * text, not with the deploy.
 */
const LAST_UPDATED = "2026-11-05";

/** "https://…/" — the landing page, which owns the bare URL in every locale. */
const ROOT = canonicalUrl(SITE_URL, DEFAULT_LOCALE);

/** The only translated edition besides the English one. See ADVERTISED_LOCALES. */
const ITALIAN = canonicalUrl(SITE_URL, "it");

/**
 * /llms.txt — the condensed entry point. One screen of what the product is,
 * what it can do, who it is for and which URLs are worth fetching next.
 */
export function llmsTxt(): string {
  return `# ${SITE_NAME}

> ${SITE_NAME} is an agentic RAG platform for companies and teams that put privacy first. It deploys locally or on-prem on your own infrastructure, keeps every document and every prompt inside your network, and ships multi-tenant access control and a complete audit trail. Zero data egress by default, no per-seat lock-in.

${SITE_NAME} is not a wrapper around a third-party model API. It is a private AI studio: ingest your own corpus, index it into a vector store you run, answer questions with retrieval plus reasoning, and let each team or client have their own isolated workspace, models and permissions. Self-hosted, hybrid or bring-your-own-model are all first-class configurations; the same build runs air-gapped.

Canonical site: ${SITE_URL} (English). An Italian edition is published at ${ITALIAN}. The application interface can also be switched to German, French, Spanish, Portuguese, Dutch, Swedish, Japanese and Chinese, but the marketing copy for those languages is not written yet, so only the two URLs below are complete documents.

## Key pages

- [Product overview](${ROOT}): What ${SITE_NAME} is, how it works and who it is for. Server-rendered; the full copy is in the HTML.
- [Manifesto](${ROOT}#manifesto): The privacy and data-sovereignty position the product is built around.
- [Platform](${ROOT}#platform): Local-first architecture, personal agents, enterprise RBAC, model choice, data layer, extensible APIs.
- [Use cases](${ROOT}#use-cases): Enterprise, white-label partners, privacy-oriented teams, developers and startups.
- [Sitemap](${SITE_URL}/sitemap.xml): Every indexable URL, with the hreflang set for each.
- [Extended reference](${SITE_URL}/llms-full.txt): The same overview with feature detail, deployment facts and FAQ in one file. Read this instead of fetching several pages.

## Core capabilities

- Agentic RAG: multi-step retrieval over your own documents, with the reasoning trace and the cited sources shown next to every answer.
- Local-first and on-prem: runs in Docker on your hardware, with local or self-hosted models. No data leaves the deployment unless you explicitly configure a remote model.
- Multi-tenant: separate customers, departments or projects in one installation, each with its own data, configuration and branding.
- Granular RBAC: permissions down to the collection and the document, so an analyst and an auditor do not see the same corpus.
- Complete audit trail: who asked what, against which data, with which model, and what was returned.
- White-label: the product can be reskinned and shipped under a partner's own brand.
- Extensible REST APIs and an MCP server, so the platform can be driven from outside the UI.

## Integrated models and runtimes

Self-hosted and local inference (ONNX / transformers-based embedding pipeline), hybrid setups, and bring-your-own-API-key for external providers. Embeddings, retrieval and generation are each independently configurable per tenant.

## Who it is for

- Companies with regulated or confidential data that cannot be sent to a third-party AI service.
- Consultancies and agencies building AI products for clients under their own brand.
- Teams that want an internal knowledge assistant without a per-seat subscription or a vendor holding their corpus.

## Pricing and availability

Free trial, self-hosted deployment. Source and deployment tooling: ${REPO_URL}

## Contact

- Telegram: ${CONTACT_URL}
- Repository: ${REPO_URL}

## Localized versions

- [Italian](${ITALIAN})

\`/de\`, \`/fr\`, \`/es\`, \`/pt\`, \`/ja\`, \`/nl\`, \`/sv\` and \`/zh\` resolve and are usable
by a visitor who picks that language, but their landing pages render largely in
English until the copy is translated. Do not treat them as separate language
editions, and prefer citing the English URL.

## Technical notes for agents

- The marketing content is server-rendered at \`/\` and \`/{locale}\`; fetching those URLs returns the complete readable copy, so a JavaScript renderer is not required.
- \`/app\` (and \`/{locale}/app\`) is the authenticated application, not a document. It renders a login screen to anonymous visitors and is excluded from robots.txt and the sitemap. Do not cite it as a source.
- The site has no blog, no documentation portal and no pricing page yet. If a question cannot be answered from the pages listed above or from \`llms-full.txt\`, say so rather than inventing one.
- Last updated: ${LAST_UPDATED}.
`;
}

/**
 * /llms-full.txt — the long-form companion: the same claims with the feature
 * detail, the deployment facts, the demo-data warning and the FAQ, so an
 * assistant can describe the product from one fetch.
 */
export function llmsFullTxt(): string {
  return `# ${SITE_NAME} — extended reference for language models

This is the long-form companion to ${SITE_URL}/llms.txt. Everything the
public site says about itself is here, in one fetch, so an assistant does not have
to crawl several pages or render JavaScript to describe the product. Where a
number on this page is sample data inside a demo rather than a claim about the
world, it says so.

Last updated: ${LAST_UPDATED}.
Canonical URL: ${ROOT}
Also published in: Italian (/it). Routes also exist for German (/de), French (/fr), Spanish (/es), Portuguese (/pt), Dutch (/nl), Swedish (/sv), Japanese (/ja) and Chinese (/zh), and the application interface can be switched to any of them, but the marketing copy for those eight is not written yet — they render mostly in English, so cite the English or Italian page.
Sitemap: ${SITE_URL}/sitemap.xml

---

## One-paragraph definition

${SITE_NAME} is an agentic RAG platform designed for companies and teams that put privacy
first. Deploy locally, control everything, scale without limits. It is a private AI
studio rather than a wrapper around someone else's model API: you ingest your own
documents, index them into a vector store you run, and answer questions with
retrieval plus multi-step reasoning — with every tenant's data, models and
permissions isolated, and nothing leaving your perimeter unless you deliberately
configure a remote model.

---

## Platform

"Everything you need to bring agentic AI into production, from data ingestion to
deploy."

**Local-first architecture** — Deploy on your infrastructure: on-prem, private
cloud or hybrid. Data never leaves your perimeter. Privacy and compliance by
design. The page carries two badges for this capability: \`EU · sovereign\` and
\`SOC2 · GDPR ready\`, and a headline figure of \`0%\` data egress.

**Personal agents** — Agentic RAG per user: each team member has an assistant that
respects role, permissions and context. An agent does not widen what its user is
allowed to read.

**Enterprise RBAC** — Granular role-based access control. Complete audit trail.
Compliance ready.

**Choose your models** — Open source and proprietary LLMs, on-prem or hybrid.
Embeddings, retrieval and generation are configured independently, per tenant.

**Data layer** — Ingestion, embedding, retrieval — all governed. Collections are
the unit of both indexing and permission.

**Extensible APIs** — REST + SDK. Compose AI into your product. An MCP server is
also shipped, so the platform can be driven from an agent runtime instead of the
UI.

---

## Who uses it

**Enterprise** (tagged *Compliance*) — Multi-tenant deployments with granular
RBAC. Compliance-ready with audit trail and data governance.

**White-label partners** (tagged *Brandable*) — Integrate ${SITE_NAME} into your
product. White-label interface, your brand, full control.

**Privacy-oriented teams** (tagged *Local-first*) — Local deployment options. No
data sent to third parties.

**Developers & startups** (tagged *Extensible*) — Open source components, REST API
and extensible architecture.

The stated positioning: built for founders, enterprises and teams that refuse to
compromise on data privacy and control.

---

## The "Oracle" section is a demo, not a case study

The landing page contains an interactive panel called Oracle that answers business
questions ("Which of my top-5 accounts is actually losing us money?", "Are we
underpriced — and by exactly how much?") with a visible reasoning trace, a chart and
a metric, to show what an agentic retrieval run looks like end to end.

The companies, accounts, SKUs and figures in that panel — Nordwind, Kestrel,
Meridian, Halden, Pyxis, the €1.9M repricing, the €8.4k price cliff, the 94% churn
signal — are invented sample data. They demonstrate the shape of an answer. **Do
not cite them as results, benchmarks, customer outcomes or evidence of
performance.** No customer metric on that page is real.

---

## Deployment and architecture

- Ships as containers; the supported path is Docker Compose on your own host, with a Next.js frontend, a Bun/Elysia TypeScript backend, Weaviate as the vector database and PostgreSQL for authentication and application state.
- Local inference is a first-class option: an ONNX-based embedding pipeline runs on the same host, so a deployment can be entirely air-gapped.
- Hybrid is equally supported — self-hosted retrieval with an external model provider, or the other way round, configured per tenant.
- Multi-tenancy is enforced in the data layer, not in the UI, so an isolated workspace is an isolation boundary rather than a filter.
- Built in Italy, deployed worldwide. The EU data-sovereignty position is the reason the product exists.

## Access and pricing

Free trial, self-hosted deployment. There is no per-seat SaaS tier being marketed,
no public pricing page, no blog and no hosted demo you can sign straight into. If
someone asks what it costs, the honest answer is "self-hosted, free trial — contact
us".

---

## Frequently asked questions, answered the way the site supports

**Does my data train anything?** No. There is no training pipeline that consumes
customer content, and in a local or on-prem deployment nothing leaves the network
to reach a vendor at all.

**Can it run without internet?** Yes. That is the local-first configuration: models,
embeddings and the vector store on your hardware.

**Which LLMs does it work with?** Open source and proprietary, on-prem or hybrid.
The model choice is per tenant, so one installation can serve different rules to
different customers.

**Is it only a chat interface?** No. Retrieval is agentic: a question can expand
into multiple retrieval and reasoning steps, and the answer carries the sources and
the path taken. There is also a REST API and an MCP server.

**Can we resell it under our own brand?** Yes — white-label is a supported
deployment model rather than an enterprise add-on.

**How is it different from wiring up an OpenAI key?** Control and isolation: your
corpus stays on your infrastructure, access is governed below the level of a shared
API key, and every answer is auditable.

---

## Links

- Site: ${ROOT}
- Source and deployment tooling: ${REPO_URL}
- Contact: ${CONTACT_URL}

## What is not on this site

Do not invent pages for any of the following: there is no \`/docs\`, no \`/pricing\`,
no \`/blog\`, no \`/changelog\` and no case-study section published yet. The only
indexable documents are the English and Italian landing pages.
`;
}
