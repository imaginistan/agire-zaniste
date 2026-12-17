// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! `agir-mcp`: a read-only MCP (Model Context Protocol) server for the public content of
//! Agirê Zanistê.
//!
//! An assistant a parent or teacher already uses can search the school's lessons, library books
//! and films, and prepare a learning path that opens in the app. The server is a client of the
//! school's *public* content only; it has no accounts, keeps nothing, and never sees learner data.

#![cfg_attr(test, allow(clippy::unwrap_used, clippy::expect_used))]

pub mod config;
pub mod content;
pub mod model;
pub mod path;
pub mod search;
pub mod server;
pub mod source;
pub mod text;
pub mod transport;

use std::sync::Arc;

use config::Config;
use content::Content;
use server::AgirServer;
use source::{ContentSource, DirSource, HttpOptions, HttpSource};

/// Builds the server for a configuration: the local content folder when `AGIR_CONTENT_DIR` is
/// set, the deployed site at the base URL otherwise.
pub fn build_server(config: &Config) -> Result<AgirServer, String> {
    let source: Arc<dyn ContentSource> = match &config.content_dir {
        Some(dir) => Arc::new(DirSource::new(dir).map_err(|e| e.to_string())?),
        None => Arc::new(
            HttpSource::new(
                &config.base_url,
                HttpOptions {
                    cache_ttl: config.cache_ttl,
                    max_response_bytes: config.max_response_bytes,
                    timeout: config.fetch_timeout,
                    ..HttpOptions::default()
                },
            )
            .map_err(|e| e.to_string())?,
        ),
    };
    Ok(AgirServer::new(Arc::new(Content::new(source)), &config.base_url, config.tool_timeout))
}
