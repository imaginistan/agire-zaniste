// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! The two ways to talk to the server: standard input and output, and streamable HTTP.
//!
//! The HTTP side is stateless (no sessions, no stored state), binds to the loopback address by
//! default, answers only to the configured `Host` names, refuses requests that carry an `Origin`
//! header unless it is on the allow-list (protection against DNS rebinding, as the MCP
//! specification requires), limits the request body and the time a request may take, and logs
//! only the route, status and duration of a request.

use std::sync::Arc;
use std::time::{Duration, Instant};

use axum::Router;
use axum::extract::{Request, State};
use axum::http::{HeaderValue, StatusCode, header};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use rmcp::ServiceExt;
use rmcp::transport::streamable_http_server::session::never::NeverSessionManager;
use rmcp::transport::streamable_http_server::{StreamableHttpServerConfig, StreamableHttpService};
use tokio_util::sync::CancellationToken;

use crate::config::Config;
use crate::server::AgirServer;

/// Serves one client over standard input and output until it disconnects.
pub async fn serve_stdio(server: AgirServer) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let running = server.serve(rmcp::transport::stdio()).await?;
    running.waiting().await?;
    Ok(())
}

async fn guard(State(limit): State<Duration>, request: Request, next: Next) -> Response {
    let route = match request.uri().path() {
        "/mcp" => "/mcp",
        "/healthz" => "/healthz",
        _ => "other",
    };
    let method = request.method().clone();
    let started = Instant::now();
    let mut response = match tokio::time::timeout(limit, next.run(request)).await {
        Ok(response) => response,
        Err(_) => (StatusCode::GATEWAY_TIMEOUT, "The request took too long.").into_response(),
    };
    let headers = response.headers_mut();
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    headers.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    tracing::info!(
        method = %method,
        route,
        status = response.status().as_u16(),
        duration_ms = u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX),
        "http request"
    );
    response
}

/// The HTTP application: `POST /mcp` (the MCP endpoint) and `GET /healthz`.
pub fn router(config: &Config, server: AgirServer, shutdown: CancellationToken) -> Router {
    let mcp = StreamableHttpServerConfig::default()
        .with_legacy_session_mode(false)
        .with_json_response(true)
        .with_sse_keep_alive(None)
        .with_allowed_hosts(config.allowed_hosts.clone())
        .with_allowed_origins(config.allowed_origins.clone())
        .enforce_origin_validation()
        .with_max_request_body_bytes(config.max_request_bytes)
        .with_cancellation_token(shutdown);
    let service = StreamableHttpService::new(move || Ok(server.clone()), Arc::new(NeverSessionManager::default()), mcp);
    guarded(Router::new().nest_service("/mcp", service).route("/healthz", get(|| async { "ok" })), config.request_timeout)
}

/// Adds the time limit, the response headers and the request log to a router.
pub fn guarded(app: Router, request_timeout: Duration) -> Router {
    app.layer(middleware::from_fn_with_state(request_timeout, guard))
}

/// Runs the HTTP transport until Ctrl-C.
pub async fn serve_http(config: &Config, server: AgirServer) -> std::io::Result<()> {
    let shutdown = CancellationToken::new();
    let app = router(config, server, shutdown.clone());
    let listener = tokio::net::TcpListener::bind((config.host, config.port)).await?;
    tracing::info!(address = %listener.local_addr()?, "listening on /mcp");
    let stop = shutdown.clone();
    axum::serve(listener, app)
        .with_graceful_shutdown(async move {
            let _ = tokio::signal::ctrl_c().await;
            stop.cancel();
        })
        .await
}
