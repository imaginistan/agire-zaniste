// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! Settings, read once at start-up from environment variables.
//!
//! The base URL and every limit come from the environment, never from tool input, so an
//! assistant cannot point the server at another address.

use std::collections::HashMap;
use std::net::IpAddr;
use std::path::PathBuf;
use std::time::Duration;

use reqwest::Url;

pub const DEFAULT_BASE_URL: &str = "https://agirezaniste.org";
pub const DEFAULT_PORT: u16 = 8787;

#[derive(Debug, Clone)]
pub struct Config {
    /// Where links point and, without `content_dir`, where the content is read from.
    pub base_url: String,
    /// A local copy of the repository's `content/` folder; replaces the network source.
    pub content_dir: Option<PathBuf>,
    pub cache_ttl: Duration,
    pub max_response_bytes: usize,
    pub fetch_timeout: Duration,
    /// Longest a tool call may run.
    pub tool_timeout: Duration,
    /// Longest an HTTP request may take.
    pub request_timeout: Duration,
    /// Largest HTTP request body.
    pub max_request_bytes: usize,
    pub host: IpAddr,
    pub port: u16,
    /// Host names the HTTP transport answers to (the `Host` header). Loopback names by default.
    pub allowed_hosts: Vec<String>,
    /// Browser origins the HTTP transport accepts. None by default: a request that carries an
    /// `Origin` header is refused, a request without one (every non-browser client) is served.
    pub allowed_origins: Vec<String>,
    pub log_level: tracing::Level,
}

/// The base URL as it is used everywhere: `https` (or `http` for a loopback test server), a host,
/// no credentials, query or fragment, and no trailing slash.
pub fn parse_base_url(text: &str) -> Result<String, String> {
    let url = Url::parse(text.trim()).map_err(|_| "AGIR_BASE_URL is not a valid URL".to_owned())?;
    let loopback = matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"));
    match url.scheme() {
        "https" => {}
        "http" if loopback => {}
        _ => return Err("AGIR_BASE_URL must start with https:// (http:// is allowed only for localhost)".to_owned()),
    }
    if url.host_str().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
    {
        return Err("AGIR_BASE_URL must be an address without credentials, query or fragment".to_owned());
    }
    Ok(url.as_str().trim_end_matches('/').to_owned())
}

fn number<T: std::str::FromStr>(vars: &HashMap<String, String>, key: &str, default: T) -> Result<T, String> {
    match vars.get(key).map(|v| v.trim()).filter(|v| !v.is_empty()) {
        None => Ok(default),
        Some(text) => text.parse().map_err(|_| format!("{key} is not a valid number")),
    }
}

fn list(vars: &HashMap<String, String>, key: &str) -> Option<Vec<String>> {
    vars.get(key).map(|v| v.split(',').map(|s| s.trim().to_owned()).filter(|s| !s.is_empty()).collect())
}

impl Config {
    /// Reads the settings from the process environment.
    pub fn from_env() -> Result<Self, String> {
        let vars: HashMap<String, String> = std::env::vars().filter(|(k, _)| k.starts_with("AGIR_") || k == "PORT").collect();
        Self::from_vars(&vars)
    }

    /// Reads the settings from a map (tests give their own).
    pub fn from_vars(vars: &HashMap<String, String>) -> Result<Self, String> {
        let base_url = parse_base_url(vars.get("AGIR_BASE_URL").map_or(DEFAULT_BASE_URL, String::as_str))?;
        let content_dir = vars.get("AGIR_CONTENT_DIR").map(|v| v.trim()).filter(|v| !v.is_empty()).map(PathBuf::from);
        let host = match vars.get("AGIR_MCP_HOST").map(|v| v.trim()).filter(|v| !v.is_empty()) {
            None => IpAddr::from([127, 0, 0, 1]),
            Some(text) => text.parse().map_err(|_| "AGIR_MCP_HOST must be an IP address".to_owned())?,
        };
        let log_level = match vars.get("AGIR_LOG").map_or("info", |v| v.trim()) {
            "error" => tracing::Level::ERROR,
            "warn" => tracing::Level::WARN,
            "info" | "" => tracing::Level::INFO,
            "debug" => tracing::Level::DEBUG,
            _ => return Err("AGIR_LOG must be error, warn, info or debug".to_owned()),
        };
        let config = Self {
            base_url,
            content_dir,
            cache_ttl: Duration::from_secs(number(vars, "AGIR_CACHE_TTL_SECS", 300)?),
            max_response_bytes: number(vars, "AGIR_MAX_RESPONSE_BYTES", 4 * 1024 * 1024)?,
            fetch_timeout: Duration::from_secs(number(vars, "AGIR_FETCH_TIMEOUT_SECS", 15)?),
            tool_timeout: Duration::from_secs(number(vars, "AGIR_TOOL_TIMEOUT_SECS", 25)?),
            request_timeout: Duration::from_secs(number(vars, "AGIR_REQUEST_TIMEOUT_SECS", 30)?),
            max_request_bytes: number(vars, "AGIR_MAX_REQUEST_BYTES", 64 * 1024)?,
            host,
            port: number(vars, "PORT", DEFAULT_PORT)?,
            allowed_hosts: list(vars, "AGIR_MCP_ALLOWED_HOSTS")
                .unwrap_or_else(|| vec!["localhost".into(), "127.0.0.1".into(), "::1".into()]),
            allowed_origins: list(vars, "AGIR_MCP_ALLOWED_ORIGINS").unwrap_or_default(),
            log_level,
        };
        if config.max_response_bytes == 0
            || config.max_request_bytes == 0
            || config.tool_timeout.is_zero()
            || config.request_timeout.is_zero()
            || config.fetch_timeout.is_zero()
        {
            return Err("sizes and timeouts must be greater than zero".to_owned());
        }
        Ok(config)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vars(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs.iter().map(|(k, v)| ((*k).to_owned(), (*v).to_owned())).collect()
    }

    #[test]
    fn defaults_are_the_safe_ones() {
        let config = Config::from_vars(&HashMap::new()).expect("defaults");
        assert_eq!(config.base_url, "https://agirezaniste.org");
        assert_eq!(config.host, IpAddr::from([127, 0, 0, 1]));
        assert!(config.allowed_origins.is_empty());
        assert!(config.content_dir.is_none());
    }

    #[test]
    fn the_base_url_is_normalised_and_checked() {
        assert_eq!(parse_base_url("https://example.org/").as_deref(), Ok("https://example.org"));
        assert_eq!(parse_base_url(" https://example.org/school/ ").as_deref(), Ok("https://example.org/school"));
        assert_eq!(parse_base_url("http://localhost:3000").as_deref(), Ok("http://localhost:3000"));
        assert!(parse_base_url("http://example.org").is_err());
        assert!(parse_base_url("ftp://example.org").is_err());
        assert!(parse_base_url("https://user:pw@example.org").is_err());
        assert!(parse_base_url("https://example.org/?a=1").is_err());
        assert!(parse_base_url("https://example.org/#x").is_err());
        assert!(parse_base_url("not a url").is_err());
    }

    #[test]
    fn bad_numbers_and_zero_limits_are_refused() {
        assert!(Config::from_vars(&vars(&[("PORT", "x")])).is_err());
        assert!(Config::from_vars(&vars(&[("AGIR_MAX_REQUEST_BYTES", "0")])).is_err());
        assert!(Config::from_vars(&vars(&[("AGIR_LOG", "trace")])).is_err());
        let config =
            Config::from_vars(&vars(&[("PORT", "9000"), ("AGIR_MCP_ALLOWED_HOSTS", "mcp.example.org, localhost")])).expect("config");
        assert_eq!((config.port, config.allowed_hosts.len()), (9000, 2));
    }
}
