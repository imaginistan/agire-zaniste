// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! Search over the catalogue: no model, no ranking service, no randomness.
//!
//! A query is folded (case, diacritics and Arabic-script spelling variants removed, see
//! `text::fold`) and split into words. An item matches when every word occurs in one of its
//! titles (any language the index holds) or in its description, id, type, subject or CEFR level.
//! Title matches score higher than the rest; ties are broken by kind, language, level and id, so
//! the same query on the same content always returns the same list in the same order.

use std::collections::BTreeMap;

use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use crate::model::{Book, Catalogue, Lesson, Video};
use crate::text::{fold, tokens};

pub const DEFAULT_LIMIT: usize = 20;
pub const MAX_LIMIT: usize = 50;
pub const MAX_QUERY_CHARS: usize = 200;
const MAX_WORDS: usize = 12;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Lesson,
    Book,
    Video,
}

#[derive(Debug, Clone, Default)]
pub struct SearchQuery {
    pub text: String,
    pub language: Option<String>,
    pub kind: Option<Kind>,
    pub level: Option<u8>,
    pub limit: usize,
}

/// One search result.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
pub struct Hit {
    pub kind: Kind,
    pub id: String,
    /// The same as `id`: the value to use as `ref` in a path step.
    #[serde(rename = "ref")]
    pub reference: String,
    /// Content language of a lesson or book. Films have none: see `title_languages`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    pub title: String,
    /// Titles in other languages the index holds (translations of a lesson, titles of a film).
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub other_titles: BTreeMap<String, String>,
    pub level: u8,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    /// Lesson type (vocabulary, story, logic, ...) or book kind (tale, comic).
    #[serde(rename = "type", skip_serializing_if = "Option::is_none")]
    pub item_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subject: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cefr_level: Option<String>,
    /// True when native speakers have not reviewed the item yet.
    pub needs_review: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cards: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pages: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration_seconds: Option<u32>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
pub struct SearchResult {
    /// How many items matched before the limit was applied.
    pub total_matches: usize,
    pub hits: Vec<Hit>,
    /// Things the caller should know, for example that books cannot be searched on this source.
    pub notes: Vec<String>,
}

struct Doc {
    hit: Hit,
    /// Folded titles: the main one and every translation.
    titles: Vec<String>,
    /// Folded description, id, type, subject and CEFR level.
    rest: String,
    /// Languages a film can be filtered by.
    languages: Vec<String>,
}

fn non_empty(text: &str) -> Option<String> {
    (!text.trim().is_empty()).then(|| text.to_owned())
}

fn lesson_doc(lesson: &Lesson) -> Doc {
    let mut titles = vec![fold(&lesson.title)];
    let mut other_titles = BTreeMap::new();
    let mut rest = vec![fold(&lesson.description), fold(&lesson.id.replace('-', " ")), fold(&lesson.lesson_type), fold(&lesson.subject)];
    if let Some(level) = &lesson.cefr_level {
        rest.push(fold(level));
    }
    for (locale, (title, description)) in &lesson.translations {
        if let Some(title) = title {
            titles.push(fold(title));
            if *title != lesson.title {
                other_titles.insert(locale.clone(), title.clone());
            }
        }
        if let Some(description) = description {
            rest.push(fold(description));
        }
    }
    Doc {
        hit: Hit {
            kind: Kind::Lesson,
            id: lesson.id.clone(),
            reference: lesson.id.clone(),
            language: Some(lesson.language.clone()),
            title: lesson.title.clone(),
            other_titles,
            level: lesson.level,
            description: non_empty(&lesson.description),
            item_type: non_empty(&lesson.lesson_type),
            subject: non_empty(&lesson.subject),
            cefr_level: lesson.cefr_level.clone(),
            needs_review: lesson.needs_review,
            cards: Some(lesson.card_count),
            pages: None,
            duration_seconds: None,
        },
        titles,
        rest: rest.join("\u{1f}"),
        languages: vec![lesson.language.clone()],
    }
}

fn book_doc(book: &Book) -> Doc {
    Doc {
        hit: Hit {
            kind: Kind::Book,
            id: book.id.clone(),
            reference: book.id.clone(),
            language: Some(book.language.clone()),
            title: book.title.clone(),
            other_titles: BTreeMap::new(),
            level: book.level,
            description: non_empty(&book.description),
            item_type: non_empty(&book.kind),
            subject: None,
            cefr_level: None,
            needs_review: book.needs_review,
            cards: None,
            pages: Some(book.page_count),
            duration_seconds: None,
        },
        titles: vec![fold(&book.title)],
        rest: [fold(&book.description), fold(&book.id.replace('-', " ")), fold(&book.kind)].join("\u{1f}"),
        languages: vec![book.language.clone()],
    }
}

fn video_doc(video: &Video) -> Doc {
    let title = video.title_for(None);
    let description = video.descriptions.get("en").or_else(|| video.descriptions.values().next()).cloned();
    let mut rest = vec![fold(&video.id.replace('-', " ")), fold(&video.subject)];
    rest.extend(video.descriptions.values().map(|d| fold(d)));
    Doc {
        hit: Hit {
            kind: Kind::Video,
            id: video.id.clone(),
            reference: video.id.clone(),
            language: None,
            title: title.clone(),
            other_titles: video.titles.iter().filter(|(_, t)| **t != title).map(|(l, t)| (l.clone(), t.clone())).collect(),
            level: video.level,
            description,
            item_type: None,
            subject: non_empty(&video.subject),
            cefr_level: None,
            needs_review: video.needs_review,
            cards: None,
            pages: None,
            duration_seconds: Some(video.duration_seconds),
        },
        titles: video.titles.values().map(|t| fold(t)).collect(),
        rest: rest.join("\u{1f}"),
        languages: video.titles.keys().cloned().collect(),
    }
}

/// How well a folded word matches a document; `None` when it does not occur.
fn score_word(doc: &Doc, word: &str) -> Option<u32> {
    let mut best = None;
    for title in &doc.titles {
        if title.contains(word) {
            let whole = tokens(title).contains(&word);
            best = best.max(Some(if whole { 5 } else { 3 }));
        }
    }
    best.or_else(|| doc.rest.contains(word).then_some(1))
}

pub fn search(catalogue: &Catalogue, query: &SearchQuery) -> SearchResult {
    let mut notes = Vec::new();
    let wants = |kind: Kind| query.kind.is_none_or(|k| k == kind);
    let mut docs: Vec<Doc> = Vec::new();
    if wants(Kind::Lesson) {
        docs.extend(catalogue.lessons.iter().map(lesson_doc));
    }
    if wants(Kind::Book) {
        match &catalogue.books {
            Some(books) => docs.extend(books.iter().map(book_doc)),
            None => notes.push(
                "Books cannot be searched on this content source because it publishes no list of books. \
                 get_book works when you already know the language and the id."
                    .to_owned(),
            ),
        }
    }
    if wants(Kind::Video) {
        match &catalogue.videos {
            Some(videos) => docs.extend(videos.iter().map(video_doc)),
            None => notes.push(
                "Films cannot be searched on this content source because it publishes no list of films. \
                 A film can still be used in a path when you know its id."
                    .to_owned(),
            ),
        }
    }

    let folded = fold(&query.text);
    let words: Vec<&str> = tokens(&folded).into_iter().take(MAX_WORDS).collect();
    let language = query.language.as_deref();

    let mut scored: Vec<(u32, Doc)> = docs
        .into_iter()
        .filter(|d| language.is_none_or(|l| d.languages.iter().any(|x| x == l)))
        .filter(|d| query.level.is_none_or(|l| d.hit.level == l))
        .filter_map(|d| {
            let mut total = 0;
            for word in &words {
                total += score_word(&d, word)?;
            }
            Some((total, d))
        })
        .collect();
    scored.sort_by(|(sa, a), (sb, b)| {
        sb.cmp(sa)
            .then(a.hit.kind.cmp(&b.hit.kind))
            .then(a.hit.language.cmp(&b.hit.language))
            .then(a.hit.level.cmp(&b.hit.level))
            .then(a.hit.id.cmp(&b.hit.id))
    });
    let total_matches = scored.len();
    let limit = if query.limit == 0 { DEFAULT_LIMIT } else { query.limit.min(MAX_LIMIT) };
    let hits = scored.into_iter().take(limit).map(|(_, d)| d.hit).collect();
    SearchResult { total_matches, hits, notes }
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use super::*;

    fn lesson(id: &str, language: &str, level: u8, title: &str, description: &str) -> Lesson {
        Lesson {
            id: id.into(),
            language: language.into(),
            level,
            lesson_type: "vocabulary".into(),
            subject: "language".into(),
            title: title.into(),
            description: description.into(),
            cefr_level: None,
            card_count: 5,
            needs_review: true,
            translations: BTreeMap::new(),
        }
    }

    fn catalogue() -> Catalogue {
        let mut sorani = lesson("reng", "ku-sorani", 1, "ڕەنگەکان", "ڕەنگی سەرەکی");
        sorani.translations.insert("tr".into(), (Some("Renkler".into()), None));
        Catalogue {
            languages: vec![],
            lessons: vec![
                lesson("sev-u-roj", "ku-kurmanji", 1, "Şev û roj", "Rojên hefteyê"),
                lesson("cirok", "ku-kurmanji", 2, "Çîroka şêr", "Çîrokek kurt"),
                lesson("alwan", "ar", 1, "الألوان", "الألوان الأساسية"),
                lesson("kitab", "ar", 2, "كِتاب", "قراءة"),
                lesson("ketab", "fa", 2, "کتاب", "خواندن"),
                sorani,
            ],
            books: Some(vec![Book {
                id: "robot-u-tov".into(),
                language: "ku-kurmanji".into(),
                level: 2,
                kind: "tale".into(),
                title: "Robot û tov".into(),
                description: "Çîroka robotekî".into(),
                page_count: 6,
                needs_review: true,
            }]),
            videos: Some(vec![Video {
                id: "rengen-kilime".into(),
                level: 1,
                subject: "language".into(),
                titles: BTreeMap::from([("ku-kurmanji".into(), "Wêneyên kilîmê".into()), ("tr".into(), "Kilimin resimleri".into())]),
                descriptions: BTreeMap::new(),
                duration_seconds: 8,
                needs_review: true,
            }]),
        }
    }

    fn ids(result: &SearchResult) -> Vec<String> {
        result.hits.iter().map(|h| format!("{:?}/{}", h.kind, h.id)).collect()
    }

    fn run(text: &str) -> SearchResult {
        search(&catalogue(), &SearchQuery { text: text.into(), ..Default::default() })
    }

    #[test]
    fn diacritics_and_case_are_ignored() {
        for query in ["ser", "ŞÊR", "şêr", "SER"] {
            assert_eq!(ids(&run(query)), ["Lesson/cirok"], "{query}");
        }
        assert_eq!(ids(&run("cirok")), ["Lesson/cirok", "Book/robot-u-tov"]);
        assert_eq!(ids(&run("sev û roj")), ["Lesson/sev-u-roj"]);
        assert_eq!(ids(&run("kilime")), ["Video/rengen-kilime"]);
        assert_eq!(ids(&run("ÎÛ")), Vec::<String>::new());
    }

    #[test]
    fn arabic_script_titles_are_found_across_spelling_variants() {
        assert_eq!(ids(&run("الألوان")), ["Lesson/alwan"]);
        assert_eq!(ids(&run("الالوان")), ["Lesson/alwan"]);
        // Arabic kaf/yeh and Persian kaf/yeh find each other, vowel marks do not matter.
        assert_eq!(ids(&run("كتاب")), ["Lesson/kitab", "Lesson/ketab"]);
        assert_eq!(ids(&run("کتاب")), ["Lesson/kitab", "Lesson/ketab"]);
        assert_eq!(ids(&run("ڕەنگەکان")), ["Lesson/reng"]);
    }

    #[test]
    fn translated_titles_are_searched_and_shown() {
        let result = run("renkler");
        assert_eq!(ids(&result), ["Lesson/reng"]);
        assert_eq!(result.hits[0].other_titles["tr"], "Renkler");
    }

    #[test]
    fn filters_narrow_the_result() {
        let by = |language: Option<&str>, kind: Option<Kind>, level: Option<u8>| {
            ids(&search(&catalogue(), &SearchQuery { language: language.map(String::from), kind, level, ..Default::default() }))
        };
        assert_eq!(by(Some("ar"), None, None), ["Lesson/alwan", "Lesson/kitab"]);
        assert_eq!(by(None, Some(Kind::Book), None), ["Book/robot-u-tov"]);
        assert_eq!(by(None, Some(Kind::Video), Some(1)), ["Video/rengen-kilime"]);
        assert_eq!(by(Some("tr"), None, None), ["Video/rengen-kilime"]);
        assert_eq!(by(Some("ku-kurmanji"), None, Some(2)), ["Lesson/cirok", "Book/robot-u-tov"]);
        assert!(by(Some("xx"), None, None).is_empty());
    }

    #[test]
    fn title_matches_rank_first_and_the_order_is_stable() {
        let a = run("roj");
        let b = run("roj");
        assert_eq!(a, b);
        assert_eq!(ids(&a)[0], "Lesson/sev-u-roj");
        assert_eq!(run("").total_matches, 8);
    }

    #[test]
    fn the_limit_is_applied_after_counting_and_is_bounded() {
        let result = search(&catalogue(), &SearchQuery { limit: 2, ..Default::default() });
        assert_eq!((result.hits.len(), result.total_matches), (2, 8));
        let result = search(&catalogue(), &SearchQuery { limit: 10_000, ..Default::default() });
        assert_eq!(result.hits.len(), 8);
    }

    #[test]
    fn unlisted_books_and_films_are_reported_not_hidden() {
        let mut c = catalogue();
        c.books = None;
        c.videos = None;
        let result = search(&c, &SearchQuery::default());
        assert_eq!(result.notes.len(), 2);
        assert_eq!(result.hits.iter().filter(|h| h.kind != Kind::Lesson).count(), 0);
        let only_lessons = search(&c, &SearchQuery { kind: Some(Kind::Lesson), ..Default::default() });
        assert!(only_lessons.notes.is_empty());
    }
}
