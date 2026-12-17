// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! The streamable HTTP transport, over a real socket, against the repository's `content/` folder.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::collections::HashMap;
use std::time::Duration;

use agir_mcp::build_server;
use agir_mcp::config::Config;
use agir_mcp::transport::{guarded, router};
use axum::Router;
use reqwest::StatusCode;
use serde_json::{Value, json};
use tokio_util::sync::CancellationToken;

const CONTENT: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../content");

fn config(extra: &[(&str, &str)]) -> Config {
    let mut vars = HashMap::from([("AGIR_CONTENT_DIR".to_owned(), CONTENT.to_owned())]);
    vars.extend(extra.iter().map(|(k, v)| ((*k).to_owned(), (*v).to_owned())));
    Config::from_vars(&vars).unwrap()
}

async fn spawn(app: Router) -> String {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    tokio::spawn(async move {
        let _ = axum::serve(listener, app).await;
    });
    format!("http://{address}")
}

async fn start(extra: &[(&str, &str)]) -> String {
    let config = config(extra);
    spawn(router(&config, build_server(&config).unwrap(), CancellationToken::new())).await
}

fn post(client: &reqwest::Client, base: &str) -> reqwest::RequestBuilder {
    client.post(format!("{base}/mcp")).header("accept", "application/json, text/event-stream").header("content-type", "application/json")
}

/// A request of protocol revision 2026-07-28: no handshake, the version and the client's
/// capabilities travel with each request.
fn modern(method: &str, id: u64, mut params: Value) -> Value {
    params["_meta"] = json!({
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientInfo": {"name": "http-test", "version": "0"},
        "io.modelcontextprotocol/clientCapabilities": {}
    });
    json!({"jsonrpc": "2.0", "id": id, "method": method, "params": params})
}

async fn modern_call(client: &reqwest::Client, base: &str, method: &str, params: Value) -> Value {
    let name = params["name"].as_str().map(str::to_owned);
    let mut request = post(client, base).header("mcp-protocol-version", "2026-07-28").header("mcp-method", method);
    if let Some(name) = name {
        request = request.header("mcp-name", name);
    }
    let response = request.json(&modern(method, 1, params)).send().await.unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    response.json().await.unwrap()
}

#[tokio::test]
async fn serves_the_current_protocol_revision_without_a_handshake() {
    let base = start(&[]).await;
    let client = reqwest::Client::new();
    let listed = modern_call(&client, &base, "tools/list", json!({})).await;
    assert_eq!(listed["result"]["tools"].as_array().unwrap().len(), 6);
    assert_eq!(listed["result"]["resultType"], "complete");

    let built = modern_call(
        &client,
        &base,
        "tools/call",
        json!({"name": "build_path", "arguments": {"title": "Reng", "language": "ku-kurmanji", "steps": [{"kind": "lesson", "language": "ku-kurmanji", "ref": "reng"}]}}),
    )
    .await;
    let link = built["result"]["structuredContent"]["link"].as_str().unwrap();
    assert!(link.starts_with("https://agirezaniste.org/en/path/open#p="), "{link}");
}

#[tokio::test]
async fn also_serves_clients_of_the_classic_revision_with_initialize() {
    let base = start(&[]).await;
    let client = reqwest::Client::new();
    let init = post(&client, &base)
        .json(&json!({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "t", "version": "0"}}}))
        .send()
        .await
        .unwrap();
    assert_eq!(init.status(), StatusCode::OK);
    assert!(init.headers().get("mcp-session-id").is_none(), "no session is created");
    let init: Value = init.json().await.unwrap();
    assert_eq!(init["result"]["serverInfo"]["name"], "agir-mcp");

    let response = post(&client, &base)
        .header("mcp-protocol-version", "2025-11-25")
        .json(&json!({"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "list_languages", "arguments": {}}}))
        .send()
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let body: Value = response.json().await.unwrap();
    assert!(body["result"]["structuredContent"]["languages"].as_array().unwrap().len() >= 5, "{body}");
}

#[tokio::test]
async fn refuses_other_hosts_and_foreign_origins_but_serves_requests_without_an_origin() {
    let base = start(&[]).await;
    let client = reqwest::Client::new();
    let body = modern("tools/list", 1, json!({}));
    let send = |origin: Option<&'static str>, host: Option<&'static str>| {
        let mut request = post(&client, &base).header("mcp-protocol-version", "2026-07-28").header("mcp-method", "tools/list").json(&body);
        if let Some(origin) = origin {
            request = request.header("origin", origin);
        }
        if let Some(host) = host {
            request = request.header("host", host);
        }
        async move { request.send().await.unwrap().status() }
    };
    assert_eq!(send(None, None).await, StatusCode::OK);
    assert_eq!(send(Some("https://evil.example"), None).await, StatusCode::FORBIDDEN);
    assert_eq!(send(Some("null"), None).await, StatusCode::FORBIDDEN);
    assert_eq!(send(Some("http://localhost:3000"), None).await, StatusCode::FORBIDDEN, "no origin is allowed unless it is configured");
    assert_eq!(send(None, Some("evil.example")).await, StatusCode::FORBIDDEN, "DNS rebinding: the Host header is checked");
    assert_eq!(send(None, Some("localhost")).await, StatusCode::OK);
}

#[tokio::test]
async fn configured_origins_and_hosts_are_accepted() {
    let base =
        start(&[("AGIR_MCP_ALLOWED_ORIGINS", "https://inspector.example:443"), ("AGIR_MCP_ALLOWED_HOSTS", "mcp.example.org,127.0.0.1")])
            .await;
    let client = reqwest::Client::new();
    let body = modern("tools/list", 1, json!({}));
    let status = |origin: &'static str, host: &'static str| {
        let request = post(&client, &base)
            .header("mcp-protocol-version", "2026-07-28")
            .header("mcp-method", "tools/list")
            .header("origin", origin)
            .header("host", host)
            .json(&body);
        async move { request.send().await.unwrap().status() }
    };
    assert_eq!(status("https://inspector.example", "mcp.example.org").await, StatusCode::OK);
    assert_eq!(status("https://other.example", "mcp.example.org").await, StatusCode::FORBIDDEN);
    assert_eq!(status("https://inspector.example", "localhost").await, StatusCode::FORBIDDEN, "localhost is no longer listed");
}

#[tokio::test]
async fn limits_the_body_and_allows_only_post_on_the_mcp_endpoint() {
    let base = start(&[("AGIR_MAX_REQUEST_BYTES", "2048")]).await;
    let client = reqwest::Client::new();
    let big = json!({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "validate_path", "arguments": {"path_file": "x".repeat(10_000)}}});
    let response = post(&client, &base).header("mcp-protocol-version", "2025-11-25").json(&big).send().await.unwrap();
    assert_eq!(response.status(), StatusCode::PAYLOAD_TOO_LARGE);
    for method in [reqwest::Method::GET, reqwest::Method::DELETE, reqwest::Method::PUT] {
        let status =
            client.request(method.clone(), format!("{base}/mcp")).header("accept", "text/event-stream").send().await.unwrap().status();
        assert!(matches!(status, StatusCode::METHOD_NOT_ALLOWED | StatusCode::NOT_ACCEPTABLE), "{method}: {status}");
    }
    assert_eq!(client.get(format!("{base}/healthz")).send().await.unwrap().text().await.unwrap(), "ok");
    assert_eq!(client.get(format!("{base}/other")).send().await.unwrap().status(), StatusCode::NOT_FOUND);
    let response = post(&client, &base).body("{not json").send().await.unwrap();
    assert!(response.status().is_client_error());
}

#[tokio::test]
async fn a_request_that_takes_too_long_is_stopped() {
    let slow = Router::new().route(
        "/slow",
        axum::routing::get(|| async {
            tokio::time::sleep(Duration::from_secs(5)).await;
            "late"
        }),
    );
    let base = spawn(guarded(slow, Duration::from_millis(200))).await;
    let started = std::time::Instant::now();
    let response = reqwest::get(format!("{base}/slow")).await.unwrap();
    assert_eq!(response.status(), StatusCode::GATEWAY_TIMEOUT);
    assert!(started.elapsed() < Duration::from_secs(3));
    assert_eq!(response.headers()["cache-control"], "no-store");
}
