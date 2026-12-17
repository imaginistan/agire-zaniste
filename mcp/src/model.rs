// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! What the server knows about the school's public content, read leniently from the public files.
//!
//! Everything here is *data from outside*: ids and languages are checked against the same
//! patterns the app uses before they are kept, text is clipped, and an entry that does not fit is
//! left out rather than repaired.

use std::collections::BTreeMap;

use serde_json::Value;

/// Most entries of one kind that are read; a larger index is cut here.
pub const MAX_ENTRIES: usize = 20_000;
const MAX_TEXT: usize = 400;

/// `^[a-z0-9][a-z0-9-]*$` with at most `max` characters (the `slug` of the app).
fn is_kebab(text: &str, min: usize, max: usize) -> bool {
    let len = text.len();
    if len < min || len > max || !text.is_ascii() {
        return false;
    }
    let mut bytes = text.bytes();
    let first_ok = bytes.next().is_some_and(|b| b.is_ascii_lowercase() || b.is_ascii_digit());
    first_ok && bytes.all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

/// A content or library id (`slug` in `src/engine/guided-path.ts`): at most 64 characters.
pub fn is_slug(text: &str) -> bool {
    is_kebab(text, 1, 64)
}

/// A language code (`languageCode` in `src/engine/guided-path.ts`): 2 to 32 characters.
pub fn is_language_code(text: &str) -> bool {
    is_kebab(text, 2, 32)
}

fn clip(text: &str) -> String {
    text.chars().take(MAX_TEXT).collect()
}

/// A language the school knows (`content/languages.json`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Language {
    pub code: String,
    pub name: String,
    pub english_name: String,
    pub script: String,
    pub dir: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Lesson {
    pub id: String,
    pub language: String,
    pub level: u8,
    pub lesson_type: String,
    pub subject: String,
    pub title: String,
    pub description: String,
    pub cefr_level: Option<String>,
    pub card_count: u32,
    pub needs_review: bool,
    /// Title and description per interface locale (`translations` in the index).
    pub translations: BTreeMap<String, (Option<String>, Option<String>)>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Book {
    pub id: String,
    pub language: String,
    pub level: u8,
    pub kind: String,
    pub title: String,
    pub description: String,
    pub page_count: u32,
    pub needs_review: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Video {
    pub id: String,
    pub level: u8,
    pub subject: String,
    pub titles: BTreeMap<String, String>,
    pub descriptions: BTreeMap<String, String>,
    pub duration_seconds: u32,
    pub needs_review: bool,
}

impl Video {
    /// The title for a language, then English, then the first one the record has.
    pub fn title_for(&self, language: Option<&str>) -> String {
        language
            .and_then(|l| self.titles.get(l))
            .or_else(|| self.titles.get("en"))
            .or_else(|| self.titles.values().next())
            .cloned()
            .unwrap_or_else(|| self.id.clone())
    }
}

/// Everything the tools search in, from one content source at one moment.
#[derive(Debug, Clone, Default)]
pub struct Catalogue {
    pub languages: Vec<Language>,
    pub lessons: Vec<Lesson>,
    /// `None` when the source cannot list the library (see `ContentSource::books`).
    pub books: Option<Vec<Book>>,
    /// `None` when the source cannot list the films.
    pub videos: Option<Vec<Video>>,
}

fn str_field(value: &Value, key: &str) -> Option<String> {
    value.get(key).and_then(Value::as_str).map(clip)
}

fn level_field(value: &Value) -> Option<u8> {
    let level = value.get("level")?.as_u64()?;
    (1..=3).contains(&level).then_some(level as u8)
}

fn count_field(value: &Value, key: &str) -> u32 {
    value.get(key).and_then(Value::as_u64).map_or(0, |n| u32::try_from(n).unwrap_or(u32::MAX))
}

fn bool_field(value: &Value, key: &str) -> bool {
    value.get(key).and_then(Value::as_bool).unwrap_or(false)
}

fn text_map(value: Option<&Value>) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    if let Some(object) = value.and_then(Value::as_object) {
        for (key, text) in object.iter().take(64) {
            if let (true, Some(text)) = (is_language_code(key), text.as_str()) {
                map.insert(key.clone(), clip(text));
            }
        }
    }
    map
}

/// One entry of `lessons` in `content/index.json`.
pub fn lesson_from_value(value: &Value) -> Option<Lesson> {
    let id = str_field(value, "id").filter(|s| is_slug(s))?;
    let language = str_field(value, "language").filter(|s| is_language_code(s))?;
    let mut translations = BTreeMap::new();
    if let Some(object) = value.get("translations").and_then(Value::as_object) {
        for (locale, layer) in object.iter().take(32) {
            if is_language_code(locale) {
                translations.insert(locale.clone(), (str_field(layer, "title"), str_field(layer, "description")));
            }
        }
    }
    Some(Lesson {
        id,
        language,
        level: level_field(value)?,
        lesson_type: str_field(value, "type").unwrap_or_default(),
        subject: str_field(value, "subject").unwrap_or_else(|| "language".to_owned()),
        title: str_field(value, "title")?,
        description: str_field(value, "description").unwrap_or_default(),
        cefr_level: str_field(value, "cefrLevel"),
        card_count: count_field(value, "cardCount"),
        needs_review: bool_field(value, "needsReview"),
        translations,
    })
}

/// A library book, from the whole book file or from a summary with the same field names.
pub fn book_from_value(value: &Value) -> Option<Book> {
    let id = str_field(value, "id").filter(|s| is_slug(s))?;
    let language = str_field(value, "language").filter(|s| is_language_code(s))?;
    let page_count = match value.get("pages").and_then(Value::as_array) {
        Some(pages) => u32::try_from(pages.len()).unwrap_or(u32::MAX),
        None => count_field(value, "pageCount"),
    };
    Some(Book {
        id,
        language,
        level: level_field(value)?,
        kind: str_field(value, "kind").unwrap_or_default(),
        title: str_field(value, "title")?,
        description: str_field(value, "description").unwrap_or_default(),
        page_count,
        needs_review: bool_field(value, "needsReview"),
    })
}

/// A film, from the whole record or from a summary with the same field names.
pub fn video_from_value(value: &Value) -> Option<Video> {
    let id = str_field(value, "id").filter(|s| is_slug(s))?;
    let titles = text_map(value.get("title"));
    if titles.is_empty() {
        return None;
    }
    Some(Video {
        id,
        level: level_field(value)?,
        subject: str_field(value, "subject").unwrap_or_else(|| "language".to_owned()),
        titles,
        descriptions: text_map(value.get("description")),
        duration_seconds: count_field(value, "durationSeconds"),
        needs_review: bool_field(value, "needsReview"),
    })
}

/// The parts of `content/index.json` the server uses.
pub struct ParsedIndex {
    pub lessons: Vec<Lesson>,
    /// Present only when the index lists books (the file of today lists lessons only).
    pub books: Option<Vec<Book>>,
    /// Present only when the index lists films.
    pub videos: Option<Vec<Video>>,
}

fn entries<T>(value: &Value, key: &str, parse: fn(&Value) -> Option<T>) -> Option<Vec<T>> {
    let list = value.get(key)?.as_array()?;
    Some(list.iter().take(MAX_ENTRIES).filter_map(parse).collect())
}

/// Reads the index. Entries that do not fit are left out; the file itself must be a JSON object.
pub fn parse_index(value: &Value) -> Option<ParsedIndex> {
    value.as_object()?;
    Some(ParsedIndex {
        lessons: entries(value, "lessons", lesson_from_value).unwrap_or_default(),
        books: entries(value, "books", book_from_value),
        videos: entries(value, "videos", video_from_value),
    })
}

/// Reads `content/languages.json`.
pub fn parse_languages(value: &Value) -> Vec<Language> {
    let Some(list) = value.as_array() else {
        return Vec::new();
    };
    list.iter()
        .take(256)
        .filter_map(|item| {
            let code = str_field(item, "code").filter(|s| is_language_code(s))?;
            Some(Language {
                name: str_field(item, "name").unwrap_or_else(|| code.clone()),
                english_name: str_field(item, "englishName").unwrap_or_else(|| code.clone()),
                script: str_field(item, "script").unwrap_or_default(),
                dir: str_field(item, "dir").unwrap_or_else(|| "ltr".to_owned()),
                code,
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn ids_follow_the_app_patterns() {
        assert!(is_slug("rengen-kilime"));
        assert!(is_slug("a"));
        assert!(!is_slug("-a"));
        assert!(!is_slug("A"));
        assert!(!is_slug("a_b"));
        assert!(!is_slug("a\n"));
        assert!(!is_slug(&"a".repeat(65)));
        assert!(is_slug(&"a".repeat(64)));
        assert!(is_language_code("ku-kurmanji"));
        assert!(!is_language_code("k"));
        assert!(!is_language_code(&"a".repeat(33)));
        assert!(!is_slug("é"));
    }

    #[test]
    fn index_entries_that_do_not_fit_are_left_out() {
        let index = json!({
            "lessons": [
                {"id": "reng", "language": "ku-kurmanji", "level": 1, "type": "vocabulary", "title": "Reng",
                 "translations": {"ku-sorani": {"title": "ڕەنگەکان"}}},
                {"id": "Bad Id", "language": "ku-kurmanji", "level": 1, "title": "x"},
                {"id": "level4", "language": "ar", "level": 4, "title": "x"},
                {"id": "notitle", "language": "ar", "level": 1}
            ]
        });
        let parsed = parse_index(&index).expect("index");
        assert_eq!(parsed.lessons.len(), 1);
        assert_eq!(parsed.lessons[0].translations["ku-sorani"].0.as_deref(), Some("ڕەنگەکان"));
        assert!(parsed.books.is_none() && parsed.videos.is_none());
    }

    #[test]
    fn a_book_and_a_film_are_read_from_their_records() {
        let book = book_from_value(&json!({"id": "robot-u-tov", "language": "ku-kurmanji", "level": 2, "kind": "tale",
            "title": "Robot û tov", "description": "d", "pages": [{}, {}, {}]}))
        .expect("book");
        assert_eq!(book.page_count, 3);
        let video = video_from_value(&json!({"id": "rengen-kilime", "level": 1, "title": {"tr": "Kilim", "ku-kurmanji": "Kilîm"},
            "description": {"tr": "d"}, "durationSeconds": 8}))
        .expect("video");
        assert_eq!(video.title_for(Some("tr")), "Kilim");
        assert_eq!(video.title_for(Some("fa")), "Kilîm");
    }
}
