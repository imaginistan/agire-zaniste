// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! Where the public content comes from.
//!
//! The server is a client of the school's public files only. `ContentSource` is the one seam:
//! `HttpSource` reads the deployed site (`{base}/content/...`), `DirSource` reads a copy of the
//! repository's `content/` folder (tests, offline use, self-hosting).

use std::fmt;

use async_trait::async_trait;
use serde_json::Value;

use crate::model::{Book, Language, Lesson, Video};

mod dir;
mod http;

pub use dir::DirSource;
pub use http::{HttpOptions, HttpSource};

/// Why a source could not answer. A missing item is not an error: it is `Ok(None)`.
#[derive(Debug)]
pub enum SourceError {
    /// The content could not be reached or was refused (network, status, timeout).
    Unavailable(String),
    /// The content was reached but is not what the school publishes (bad JSON, too large).
    Invalid(String),
}

impl fmt::Display for SourceError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Unavailable(why) => write!(f, "content source unavailable: {why}"),
            Self::Invalid(why) => write!(f, "content source returned unusable data: {why}"),
        }
    }
}

impl std::error::Error for SourceError {}

/// Read-only access to the public content. Ids and language codes passed in are already checked
/// against the app's patterns by the caller; implementations check them again.
#[async_trait]
pub trait ContentSource: Send + Sync {
    /// `"http"` or `"directory"`, for the logs and the tool notes.
    fn kind(&self) -> &'static str;

    /// `content/languages.json`.
    async fn languages(&self) -> Result<Vec<Language>, SourceError>;

    /// The lessons of `content/index.json`.
    async fn lessons(&self) -> Result<Vec<Lesson>, SourceError>;

    /// Every library book, or `None` when this source cannot list the library. The deployed site
    /// has no public list of books, so `HttpSource` answers `None` until the index carries one.
    async fn books(&self) -> Result<Option<Vec<Book>>, SourceError>;

    /// Every film, or `None` when this source cannot list the films.
    async fn videos(&self) -> Result<Option<Vec<Video>>, SourceError>;

    /// The public JSON of one lesson, `Ok(None)` when there is no such lesson.
    async fn lesson(&self, language: &str, id: &str) -> Result<Option<Value>, SourceError>;

    /// The public JSON of one library book.
    async fn book(&self, language: &str, id: &str) -> Result<Option<Value>, SourceError>;

    /// The public JSON of one film.
    async fn video(&self, id: &str) -> Result<Option<Value>, SourceError>;
}
