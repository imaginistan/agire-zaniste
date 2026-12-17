// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! The catalogue and the checks that need it: a thin layer over a `ContentSource`.

use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use schemars::JsonSchema;
use serde::Serialize;
use serde_json::Value;

use crate::model::{Catalogue, is_language_code, is_slug};
use crate::path::{FileStep, PathFile, Problem};
use crate::source::{ContentSource, SourceError};

/// A step as the assistant should describe it to a person.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
pub struct StepPreview {
    /// Position in the path, starting at 1.
    pub number: usize,
    /// `lesson`, `book`, `video` or `task`.
    pub kind: &'static str,
    /// The title of the lesson, book or film, or the text of the task.
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
}

pub struct Content {
    source: Arc<dyn ContentSource>,
}

impl Content {
    pub fn new(source: Arc<dyn ContentSource>) -> Self {
        Self { source }
    }

    pub fn source_kind(&self) -> &'static str {
        self.source.kind()
    }

    /// Languages, lessons and (when the source can list them) books and films.
    pub async fn catalogue(&self) -> Result<Catalogue, SourceError> {
        let (languages, lessons, books, videos) =
            tokio::try_join!(self.source.languages(), self.source.lessons(), self.source.books(), self.source.videos())?;
        Ok(Catalogue { languages, lessons, books, videos })
    }

    /// The full public JSON of a lesson. Only lessons of the index are fetched, so the server
    /// never asks the site for names an assistant made up.
    pub async fn lesson(&self, catalogue: &Catalogue, language: &str, id: &str) -> Result<Option<Value>, SourceError> {
        if !is_language_code(language) || !is_slug(id) || !catalogue.lessons.iter().any(|l| l.language == language && l.id == id) {
            return Ok(None);
        }
        self.source.lesson(language, id).await
    }

    /// The full public JSON of a library book.
    pub async fn book(&self, catalogue: &Catalogue, language: &str, id: &str) -> Result<Option<Value>, SourceError> {
        if !is_language_code(language) || !is_slug(id) {
            return Ok(None);
        }
        if catalogue.books.as_ref().is_some_and(|books| !books.iter().any(|b| b.language == language && b.id == id)) {
            return Ok(None);
        }
        self.source.book(language, id).await
    }

    /// Checks that a valid path file points at things the school has, and describes its steps.
    ///
    /// Lessons are looked up in the index. Books and films are looked up in the index when the
    /// source lists them, otherwise by asking for the item itself.
    pub async fn check_references(&self, catalogue: &Catalogue, file: &PathFile) -> Result<(Vec<Problem>, Vec<StepPreview>), SourceError> {
        let mut problems = Vec::new();
        let mut previews = Vec::new();
        let known: HashSet<&str> = catalogue.languages.iter().map(|l| l.code.as_str()).collect();
        if !known.contains(file.language.as_str()) {
            let mut codes: Vec<&str> = known.iter().copied().collect();
            codes.sort_unstable();
            problems.push(Problem::reference(
                "language",
                format!("\"{}\" is not a language of the school; use one of: {}", file.language, codes.join(", ")),
            ));
        }
        let lessons: HashMap<(&str, &str), &str> =
            catalogue.lessons.iter().map(|l| ((l.language.as_str(), l.id.as_str()), l.title.as_str())).collect();
        let books: Option<HashMap<(&str, &str), &str>> =
            catalogue.books.as_ref().map(|list| list.iter().map(|b| ((b.language.as_str(), b.id.as_str()), b.title.as_str())).collect());
        let videos: Option<HashMap<&str, String>> =
            catalogue.videos.as_ref().map(|list| list.iter().map(|v| (v.id.as_str(), v.title_for(None))).collect());

        for (index, step) in file.steps.iter().enumerate() {
            let at = format!("steps[{index}].ref");
            let number = index + 1;
            match step {
                FileStep::Lesson { language, reference } => match lessons.get(&(language.as_str(), reference.as_str())) {
                    Some(title) => {
                        previews.push(StepPreview { number, kind: "lesson", title: (*title).to_owned(), language: Some(language.clone()) })
                    }
                    None => problems.push(Problem::reference(
                        at,
                        format!("there is no lesson \"{reference}\" in {language}; find ids with search_content"),
                    )),
                },
                FileStep::Book { language, reference } => {
                    let title = match &books {
                        Some(map) => map.get(&(language.as_str(), reference.as_str())).map(|t| (*t).to_owned()),
                        None => self.source.book(language, reference).await?.map(|v| title_of(&v, reference)),
                    };
                    match title {
                        Some(title) => previews.push(StepPreview { number, kind: "book", title, language: Some(language.clone()) }),
                        None => problems.push(Problem::reference(
                            at,
                            format!("there is no book \"{reference}\" in {language}; find ids with search_content"),
                        )),
                    }
                }
                FileStep::Video { reference } => {
                    let title = match &videos {
                        Some(map) => map.get(reference.as_str()).cloned(),
                        None => self.source.video(reference).await?.map(|v| film_title(&v, reference)),
                    };
                    match title {
                        Some(title) => previews.push(StepPreview { number, kind: "video", title, language: None }),
                        None => {
                            problems.push(Problem::reference(at, format!("there is no film \"{reference}\"; find ids with search_content")))
                        }
                    }
                }
                FileStep::Task { text } => previews.push(StepPreview { number, kind: "task", title: text.clone(), language: None }),
            }
        }
        Ok((problems, previews))
    }
}

fn title_of(value: &Value, fallback: &str) -> String {
    value.get("title").and_then(Value::as_str).map_or_else(|| fallback.to_owned(), |t| t.chars().take(120).collect())
}

fn film_title(value: &Value, fallback: &str) -> String {
    let titles = value.get("title").and_then(Value::as_object);
    titles
        .and_then(|t| t.get("en").or_else(|| t.values().next()))
        .and_then(Value::as_str)
        .map_or_else(|| fallback.to_owned(), |t| t.chars().take(120).collect())
}
