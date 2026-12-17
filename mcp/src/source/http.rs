// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! The content of a deployed school, read over HTTPS from `{base}/content/...`.
//!
//! Only the base URL given at start-up is ever contacted: redirects to another origin are not
//! followed, every path is built from ids that passed the app's patterns, responses are capped in
//! size, and answers are kept in a small in-memory cache for a short time. Nothing is written to
//! disk and no cookies are kept.

use std::collections::HashMap;
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, Instant};

use async_trait::async_trait;
use reqwest::redirect::Policy;
use reqwest::{StatusCode, Url};
use serde_json::Value;

use super::{ContentSource, SourceError};
use crate::model::{self, Book, Language, Lesson, ParsedIndex, Video, is_language_code, is_slug};

const MAX_CACHE_ENTRIES: usize = 512;

#[derive(Debug, Clone)]
pub struct HttpOptions {
    /// How long an answer (also "not found") is reused.
    pub cache_ttl: Duration,
    /// Largest response body that is read.
    pub max_response_bytes: usize,
    pub connect_timeout: Duration,
    /// Whole request, including reading the body.
    pub timeout: Duration,
}

impl Default for HttpOptions {
    fn default() -> Self {
        Self {
            cache_ttl: Duration::from_secs(300),
            max_response_bytes: 4 * 1024 * 1024,
            connect_timeout: Duration::from_secs(5),
            timeout: Duration::from_secs(15),
        }
    }
}

struct Cached {
    at: Instant,
    /// `None` is a remembered "not found".
    body: Option<Arc<Vec<u8>>>,
}

pub struct HttpSource {
    base: String,
    client: reqwest::Client,
    options: HttpOptions,
    cache: Mutex<HashMap<String, Cached>>,
}

impl HttpSource {
    /// `base` is the normalised base URL (see `config::parse_base_url`).
    pub fn new(base: &str, options: HttpOptions) -> Result<Self, SourceError> {
        let origin = Url::parse(base).map_err(|_| SourceError::Unavailable("the base URL is not a URL".to_owned()))?;
        let loopback = matches!(origin.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"));
        let allowed = origin.clone();
        let policy = Policy::custom(move |attempt| {
            let same_origin = attempt.url().origin() == allowed.origin();
            if same_origin && attempt.previous().len() < 3 { attempt.follow() } else { attempt.stop() }
        });
        let client = reqwest::Client::builder()
            .user_agent(concat!("agir-mcp/", env!("CARGO_PKG_VERSION")))
            .connect_timeout(options.connect_timeout)
            .timeout(options.timeout)
            .redirect(policy)
            .https_only(!loopback)
            .build()
            .map_err(|_| SourceError::Unavailable("the HTTP client could not be built".to_owned()))?;
        Ok(Self { base: base.to_owned(), client, options, cache: Mutex::new(HashMap::new()) })
    }

    fn lock(&self) -> MutexGuard<'_, HashMap<String, Cached>> {
        self.cache.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    fn cached(&self, key: &str) -> Option<Option<Arc<Vec<u8>>>> {
        let cache = self.lock();
        let hit = cache.get(key)?;
        (hit.at.elapsed() < self.options.cache_ttl).then(|| hit.body.clone())
    }

    fn remember(&self, key: &str, body: Option<Arc<Vec<u8>>>) {
        let mut cache = self.lock();
        if cache.len() >= MAX_CACHE_ENTRIES {
            let ttl = self.options.cache_ttl;
            cache.retain(|_, v| v.at.elapsed() < ttl);
            if cache.len() >= MAX_CACHE_ENTRIES
                && let Some(oldest) = cache.iter().min_by_key(|(_, v)| v.at).map(|(k, _)| k.clone())
            {
                cache.remove(&oldest);
            }
        }
        cache.insert(key.to_owned(), Cached { at: Instant::now(), body });
    }

    /// One file under `{base}/content/`, from the cache or the network. `Ok(None)` is a 404.
    async fn fetch(&self, relative: &str) -> Result<Option<Arc<Vec<u8>>>, SourceError> {
        if let Some(hit) = self.cached(relative) {
            return Ok(hit);
        }
        let url = format!("{}/content/{relative}", self.base);
        let mut response = self
            .client
            .get(&url)
            .header(reqwest::header::ACCEPT, "application/json")
            .send()
            .await
            .map_err(|e| SourceError::Unavailable(describe(&e)))?;
        let status = response.status();
        if status == StatusCode::NOT_FOUND {
            self.remember(relative, None);
            return Ok(None);
        }
        if !status.is_success() {
            return Err(SourceError::Unavailable(format!("the site answered with status {}", status.as_u16())));
        }
        let max = self.options.max_response_bytes;
        if response.content_length().is_some_and(|n| n > max as u64) {
            return Err(SourceError::Invalid("a response is larger than the size limit".to_owned()));
        }
        let mut body = Vec::new();
        while let Some(chunk) = response.chunk().await.map_err(|e| SourceError::Unavailable(describe(&e)))? {
            if body.len() + chunk.len() > max {
                return Err(SourceError::Invalid("a response is larger than the size limit".to_owned()));
            }
            body.extend_from_slice(&chunk);
        }
        let body = Arc::new(body);
        self.remember(relative, Some(Arc::clone(&body)));
        Ok(Some(body))
    }

    async fn json(&self, relative: &str) -> Result<Option<Value>, SourceError> {
        match self.fetch(relative).await? {
            None => Ok(None),
            Some(bytes) => {
                serde_json::from_slice(&bytes).map(Some).map_err(|_| SourceError::Invalid("a response is not valid JSON".to_owned()))
            }
        }
    }

    async fn index(&self) -> Result<ParsedIndex, SourceError> {
        let value =
            self.json("index.json").await?.ok_or_else(|| SourceError::Unavailable("the site has no content/index.json".to_owned()))?;
        model::parse_index(&value).ok_or_else(|| SourceError::Invalid("index.json is not an object".to_owned()))
    }
}

/// A short reason that never contains the URL.
fn describe(error: &reqwest::Error) -> String {
    if error.is_timeout() {
        "the request timed out".to_owned()
    } else if error.is_connect() {
        "the connection failed".to_owned()
    } else if error.is_redirect() {
        "the site redirected to another address".to_owned()
    } else {
        "the request failed".to_owned()
    }
}

#[async_trait]
impl ContentSource for HttpSource {
    fn kind(&self) -> &'static str {
        "http"
    }

    async fn languages(&self) -> Result<Vec<Language>, SourceError> {
        let value = self
            .json("languages.json")
            .await?
            .ok_or_else(|| SourceError::Unavailable("the site has no content/languages.json".to_owned()))?;
        Ok(model::parse_languages(&value))
    }

    async fn lessons(&self) -> Result<Vec<Lesson>, SourceError> {
        Ok(self.index().await?.lessons)
    }

    async fn books(&self) -> Result<Option<Vec<Book>>, SourceError> {
        Ok(self.index().await?.books)
    }

    async fn videos(&self) -> Result<Option<Vec<Video>>, SourceError> {
        Ok(self.index().await?.videos)
    }

    async fn lesson(&self, language: &str, id: &str) -> Result<Option<Value>, SourceError> {
        if !is_language_code(language) || !is_slug(id) {
            return Ok(None);
        }
        self.json(&format!("lessons/{language}/{id}.json")).await
    }

    async fn book(&self, language: &str, id: &str) -> Result<Option<Value>, SourceError> {
        if !is_language_code(language) || !is_slug(id) {
            return Ok(None);
        }
        self.json(&format!("library/{language}/{id}.json")).await
    }

    async fn video(&self, id: &str) -> Result<Option<Value>, SourceError> {
        if !is_slug(id) {
            return Ok(None);
        }
        self.json(&format!("tv/{id}.json")).await
    }
}
