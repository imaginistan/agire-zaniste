/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
"use client";
/**
 * Credits on screen and on paper (docs/DECISIONS.md, "Credits for open content from elsewhere").
 *
 *  - `AttributionLine`: one compact line under a picture or a sound ("Picture: … · CC0 1.0 · source").
 *  - `AttributionPanel`: "Where this comes from" at the end of a book, lesson or article: the work's
 *    record and every part's, with the licence named in the interface language and linked.
 *
 * Everything is in the page: links are plain links and nothing is fetched, so a saved book keeps its
 * credits offline. The panel prints with the page (`.attribution` rules in globals.css), and URLs
 * are printed after their link text so paper keeps them. Names, titles and notices are written as
 * the source wrote them, isolated with `dir="auto"` so right-to-left interfaces do not reorder them.
 * The item's own CC BY-SA line sits beside third-party credits and is never replaced by them.
 */
import { useId } from "react";
import { creatorsByRole, licenceLink, publicDomainLine } from "@/content/attribution";
import type { ItemProvenance, PartProvenance, WorkProvenance } from "@/content/schema/provenance.schema";
import { useLocale, useT } from "@/i18n/provider";
import { formatDate } from "@/i18n/format";

type AnyRecord = WorkProvenance | PartProvenance;

/** A plain link (never fetched). On paper its address is printed after it, unless the text already is the address. */
function ExternalLink({ href, children, printUrl = true }: { href: string; children: React.ReactNode; printUrl?: boolean }) {
  return (
    <a href={href} className="underline" rel="noreferrer noopener" referrerPolicy="no-referrer" {...(printUrl ? { "data-print-url": href } : {})}>
      {children}
    </a>
  );
}

function Url({ href }: { href: string }) {
  return (
    <span dir="ltr" className="break-all">
      <ExternalLink href={href} printUrl={false}>
        {href}
      </ExternalLink>
    </span>
  );
}

function SourceName({ record }: { record: AnyRecord }) {
  const t = useT();
  const name = record.source.internal ? t("attribution.internal", { name: record.source.name }) : record.source.name;
  return <bdi>{name}</bdi>;
}

/**
 * One compact credit line under a picture, a sound or a figure. `linked={false}` writes it as text
 * only, for pictures inside a button or a card (a link may not sit inside a button); the panel at
 * the end of the page then carries the links.
 */
export function AttributionLine({ part, className = "", linked = true }: { part: PartProvenance; className?: string; linked?: boolean }) {
  const t = useT();
  const licence = licenceLink(part, t);
  const names = part.creators.map((c) => c.name).join(", ");
  return (
    <span className={`attribution attribution-line block text-xs text-muted ${className}`} data-attribution-line>
      <span>{t(`attribution.kind.${part.kind}`)}: </span>
      {names ? <bdi>{names}</bdi> : <SourceName record={part} />}
      <span aria-hidden="true"> · </span>
      {licence.url && linked ? <ExternalLink href={licence.url}>{licence.name}</ExternalLink> : <span>{licence.name}</span>}
      {part.source.url && linked ? (
        <>
          <span aria-hidden="true"> · </span>
          <ExternalLink href={part.source.url}>{t("attribution.sourceLink")}</ExternalLink>
        </>
      ) : null}
    </span>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="font-bold">{label}:</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

/** One record in full: title, creators by role, source, licence, basis, changes, date and notices. */
export function AttributionRecord({ record }: { record: AnyRecord }) {
  const t = useT();
  const locale = useLocale();
  const licence = licenceLink(record, t);
  const pd = publicDomainLine(record, t);
  const kind = "kind" in record ? t(`attribution.kind.${record.kind}`) : t("attribution.work");
  return (
    <article className="space-y-2" data-attribution-record>
      <h3 className="font-bold">
        {kind}: <cite className="not-italic" dir="auto">{record.title}</cite>
      </h3>
      <dl className="grid gap-1 text-sm">
        {creatorsByRole(record.creators).map((g) => (
          <Row key={g.role} label={t(`attribution.role.${g.role}`)}>
            <bdi>{g.names.join(", ")}</bdi>
          </Row>
        ))}
        <Row label={t("attribution.source")}>
          {record.source.url ? (
            <ExternalLink href={record.source.url} printUrl={false}>
              <SourceName record={record} />
            </ExternalLink>
          ) : (
            <SourceName record={record} />
          )}
          {record.source.url ? (
            <>
              {" "}
              <span className="text-muted">
                (<Url href={record.source.url} />)
              </span>
            </>
          ) : null}
        </Row>
        {record.source.historyUrl ? (
          <Row label={t("attribution.authorsList")}>
            <Url href={record.source.historyUrl} />
          </Row>
        ) : null}
        <Row label={t("attribution.licenceLabel")}>
          {licence.url ? <ExternalLink href={licence.url}>{licence.name}</ExternalLink> : licence.name}
        </Row>
        <Row label={t("attribution.changesLabel")}>
          {record.changes.map((c) => t(`attribution.change.${c}`)).join(", ")}
          {record.changeNote ? (
            <>
              {" "}
              (<bdi>{record.changeNote}</bdi>)
            </>
          ) : null}
        </Row>
        <Row label={t("attribution.retrieved")}>
          <time dateTime={record.retrieved}>{formatDate(`${record.retrieved}T12:00:00Z`, locale)}</time>
        </Row>
      </dl>
      {pd ? <p className="text-sm">{pd}</p> : null}
      {record.sourceMarksRemoved ? <p className="text-sm">{t("attribution.marksRemoved")}</p> : null}
      {record.notices?.length ? (
        <div className="space-y-1">
          <p className="text-sm font-bold">{t("attribution.notices")}</p>
          {record.notices.map((notice, i) => (
            <blockquote key={i} dir="auto" className="border-s-2 border-line ps-3 text-sm">
              {notice}
            </blockquote>
          ))}
        </div>
      ) : null}
    </article>
  );
}

/**
 * "Where this comes from": the item's record (work and parts). `own` is the item's own licence and
 * credit (the school's CC BY-SA notice), shown beside the third-party credits.
 */
export function AttributionPanel({ record, own }: { record: ItemProvenance | undefined; own?: { licence: string; name: string } }) {
  const t = useT();
  const id = useId();
  const records: AnyRecord[] = [...(record?.work ? [record.work] : []), ...(record?.parts ?? [])];
  if (records.length === 0) return null;
  return (
    <section aria-labelledby={id} className="attribution attribution-panel cira-card space-y-4 p-4 sm:p-5" data-attribution-panel>
      <div>
        <h2 id={id} className="text-xl font-extrabold">
          {t("attribution.heading")}
        </h2>
        <p className="mt-1 text-sm text-muted">{t("attribution.intro")}</p>
      </div>
      <ul className="space-y-5">
        {records.map((r, i) => (
          <li key={"ref" in r ? r.ref : `work-${i}`}>
            <AttributionRecord record={r} />
          </li>
        ))}
      </ul>
      {own ? (
        <p className="text-sm" data-attribution-own>
          {t("attribution.thisVersion", { licence: t(`attribution.licence.${own.licence}`), name: own.name })}
        </p>
      ) : null}
    </section>
  );
}
