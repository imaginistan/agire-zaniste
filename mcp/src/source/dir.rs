// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! The content of a local copy of the repository's `content/` folder.

use std::path::{Path, PathBuf};

use async_trait::async_trait;
use serde_json::Value;

use super::{ContentSource, SourceError};
use crate::model::{self, Book, Language, Lesson, MAX_ENTRIES, Video, book_from_value, is_language_code, is_slug, video_from_value};

/// A file larger than this is not read (the biggest lesson is a few hundred kilobytes).
const MAX_FILE_BYTES: u64 = 4 * 1024 * 1024;

pub struct DirSource {
    root: PathBuf,
}

impl DirSource {
    /// `root` is the `content/` folder. It must exist and contain `index.json`.
    pub fn new(root: impl Into<PathBuf>) -> Result<Self, SourceError> {
        let root = root.into();
        if !root.join("index.json").is_file() {
            return Err(SourceError::Unavailable("the content folder has no index.json".to_owned()));
        }
        Ok(Self { root })
    }

    async fn read_json(path: &Path) -> Result<Option<Value>, SourceError> {
        let meta = match tokio::fs::metadata(path).await {
            Ok(meta) => meta,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
            Err(e) => return Err(SourceError::Unavailable(format!("cannot read a content file: {e}"))),
        };
        if !meta.is_file() {
            return Ok(None);
        }
        if meta.len() > MAX_FILE_BYTES {
            return Err(SourceError::Invalid("a content file is too large".to_owned()));
        }
        let bytes = tokio::fs::read(path).await.map_err(|e| SourceError::Unavailable(format!("cannot read a content file: {e}")))?;
        serde_json::from_slice(&bytes).map(Some).map_err(|_| SourceError::Invalid("a content file is not valid JSON".to_owned()))
    }

    /// The `*.json` file names of a folder, sorted; a missing folder is an empty list.
    async fn json_names(dir: &Path) -> Result<Vec<String>, SourceError> {
        let mut reader = match tokio::fs::read_dir(dir).await {
            Ok(reader) => reader,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
            Err(e) => return Err(SourceError::Unavailable(format!("cannot list a content folder: {e}"))),
        };
        let mut names = Vec::new();
        while let Some(entry) =
            reader.next_entry().await.map_err(|e| SourceError::Unavailable(format!("cannot list a content folder: {e}")))?
        {
            if let Some(name) = entry.file_name().to_str().and_then(|n| n.strip_suffix(".json"))
                && is_slug(name)
                && names.len() < MAX_ENTRIES
            {
                names.push(name.to_owned());
            }
        }
        names.sort();
        Ok(names)
    }

    async fn required(&self, name: &str) -> Result<Value, SourceError> {
        Self::read_json(&self.root.join(name)).await?.ok_or_else(|| SourceError::Unavailable(format!("the content folder has no {name}")))
    }
}

#[async_trait]
impl ContentSource for DirSource {
    fn kind(&self) -> &'static str {
        "directory"
    }

    async fn languages(&self) -> Result<Vec<Language>, SourceError> {
        Ok(model::parse_languages(&self.required("languages.json").await?))
    }

    async fn lessons(&self) -> Result<Vec<Lesson>, SourceError> {
        let index = self.required("index.json").await?;
        model::parse_index(&index)
            .map(|parsed| parsed.lessons)
            .ok_or_else(|| SourceError::Invalid("index.json is not an object".to_owned()))
    }

    async fn books(&self) -> Result<Option<Vec<Book>>, SourceError> {
        let library = self.root.join("library");
        let mut folders = Vec::new();
        match tokio::fs::read_dir(&library).await {
            Ok(mut reader) => {
                while let Ok(Some(entry)) = reader.next_entry().await {
                    if let Some(name) = entry.file_name().to_str()
                        && is_language_code(name)
                        && entry.file_type().await.is_ok_and(|t| t.is_dir())
                    {
                        folders.push(name.to_owned());
                    }
                }
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => return Err(SourceError::Unavailable(format!("cannot list the library: {e}"))),
        }
        folders.sort();
        let mut books = Vec::new();
        for language in folders {
            for id in Self::json_names(&library.join(&language)).await? {
                let Some(value) = Self::read_json(&library.join(&language).join(format!("{id}.json"))).await? else {
                    continue;
                };
                match book_from_value(&value) {
                    Some(book) if book.language == language && book.id == id => books.push(book),
                    _ => tracing::warn!(language = %language, "a library file was skipped: it does not match its place"),
                }
            }
        }
        Ok(Some(books))
    }

    async fn videos(&self) -> Result<Option<Vec<Video>>, SourceError> {
        let mut videos = Vec::new();
        for id in Self::json_names(&self.root.join("tv")).await? {
            let Some(value) = Self::read_json(&self.root.join("tv").join(format!("{id}.json"))).await? else {
                continue;
            };
            match video_from_value(&value) {
                Some(video) if video.id == id => videos.push(video),
                _ => tracing::warn!("a film file was skipped: it does not match its place"),
            }
        }
        Ok(Some(videos))
    }

    async fn lesson(&self, language: &str, id: &str) -> Result<Option<Value>, SourceError> {
        if !is_language_code(language) || !is_slug(id) {
            return Ok(None);
        }
        Self::read_json(&self.root.join("lessons").join(language).join(format!("{id}.json"))).await
    }

    async fn book(&self, language: &str, id: &str) -> Result<Option<Value>, SourceError> {
        if !is_language_code(language) || !is_slug(id) {
            return Ok(None);
        }
        Self::read_json(&self.root.join("library").join(language).join(format!("{id}.json"))).await
    }

    async fn video(&self, id: &str) -> Result<Option<Value>, SourceError> {
        if !is_slug(id) {
            return Ok(None);
        }
        Self::read_json(&self.root.join("tv").join(format!("{id}.json"))).await
    }
}
