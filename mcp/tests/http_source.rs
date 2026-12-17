// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! The HTTP content source against a small local server that serves the repository's `content/`
//! folder the way the app's `/content/...` route does.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;

use agir_mcp::source::{ContentSource, HttpOptions, HttpSource, SourceError};
use axum::Router;
use axum::extract::Request;
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};

fn content_dir() -> PathBuf {
    PathBuf::from(concat!(env!("CARGO_MANIFEST_DIR"), "/../content"))
}

#[derive(Clone, Copy)]
enum Mode {
    Normal,
    Redirect,
    Slow,
    Broken,
}

struct Fixture {
    base: String,
    hits: Arc<AtomicUsize>,
}

async fn start(mode: Mode) -> Fixture {
    let hits = Arc::new(AtomicUsize::new(0));
    let counter = Arc::clone(&hits);
    let app = Router::new().fallback(move |request: Request| {
        let counter = Arc::clone(&counter);
        async move {
            counter.fetch_add(1, Ordering::SeqCst);
            match mode {
                Mode::Redirect => return (StatusCode::FOUND, [(header::LOCATION, "http://example.invalid/steal")]).into_response(),
                Mode::Slow => {
                    tokio::time::sleep(Duration::from_secs(5)).await;
                }
                Mode::Broken => return StatusCode::INTERNAL_SERVER_ERROR.into_response(),
                Mode::Normal => {}
            }
            serve_file(request.uri().path()).await
        }
    });
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address: SocketAddr = listener.local_addr().unwrap();
    tokio::spawn(async move {
        let _ = axum::serve(listener, app).await;
    });
    Fixture { base: format!("http://{address}"), hits }
}

async fn serve_file(path: &str) -> Response {
    let Some(relative) = path.strip_prefix("/content/") else {
        return StatusCode::NOT_FOUND.into_response();
    };
    if relative.contains("..") {
        return StatusCode::BAD_REQUEST.into_response();
    }
    match tokio::fs::read(content_dir().join(relative)).await {
        Ok(bytes) => ([(header::CONTENT_TYPE, "application/json")], bytes).into_response(),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

fn options(ttl_ms: u64, max: usize) -> HttpOptions {
    HttpOptions {
        cache_ttl: Duration::from_millis(ttl_ms),
        max_response_bytes: max,
        connect_timeout: Duration::from_secs(2),
        timeout: Duration::from_secs(2),
    }
}

#[tokio::test]
async fn reads_languages_lessons_and_items_over_http() {
    let fixture = start(Mode::Normal).await;
    let source = HttpSource::new(&fixture.base, options(60_000, 4 << 20)).unwrap();
    assert_eq!(source.kind(), "http");
    let languages = source.languages().await.unwrap();
    assert!(languages.iter().any(|l| l.code == "ku-kurmanji" && l.dir == "ltr"));
    let lessons = source.lessons().await.unwrap();
    assert!(lessons.iter().any(|l| l.id == "reng" && l.language == "ku-kurmanji" && l.level == 1));
    // The deployed index lists lessons only, so books and films cannot be listed over HTTP.
    assert!(source.books().await.unwrap().is_none());
    assert!(source.videos().await.unwrap().is_none());
    let lesson = source.lesson("ku-kurmanji", "reng").await.unwrap().unwrap();
    assert_eq!(lesson["id"], "reng");
    assert_eq!(source.book("ku-kurmanji", "robot-u-tov").await.unwrap().unwrap()["id"], "robot-u-tov");
    assert_eq!(source.video("rengen-kilime").await.unwrap().unwrap()["id"], "rengen-kilime");
    assert!(source.lesson("ku-kurmanji", "no-such-lesson").await.unwrap().is_none());
}

#[tokio::test]
async fn ids_that_could_leave_the_content_folder_are_not_requested() {
    let fixture = start(Mode::Normal).await;
    let source = HttpSource::new(&fixture.base, options(60_000, 4 << 20)).unwrap();
    for bad in ["..", "../index", "a/b", "A", "x y", "%2e%2e", ""] {
        assert!(source.lesson("ku-kurmanji", bad).await.unwrap().is_none(), "{bad}");
        assert!(source.video(bad).await.unwrap().is_none(), "{bad}");
    }
    assert!(source.book("../x", "reng").await.unwrap().is_none());
    assert_eq!(fixture.hits.load(Ordering::SeqCst), 0, "nothing was requested");
}

#[tokio::test]
async fn answers_are_cached_for_the_ttl_and_then_fetched_again() {
    let fixture = start(Mode::Normal).await;
    let source = HttpSource::new(&fixture.base, options(300, 4 << 20)).unwrap();
    source.lessons().await.unwrap();
    source.lessons().await.unwrap();
    source.books().await.unwrap();
    assert_eq!(fixture.hits.load(Ordering::SeqCst), 1, "one request for three reads");
    // A missing item is remembered as well.
    assert!(source.video("nothing-here").await.unwrap().is_none());
    assert!(source.video("nothing-here").await.unwrap().is_none());
    assert_eq!(fixture.hits.load(Ordering::SeqCst), 2);
    tokio::time::sleep(Duration::from_millis(400)).await;
    source.lessons().await.unwrap();
    assert_eq!(fixture.hits.load(Ordering::SeqCst), 3, "expired entries are fetched again");
}

#[tokio::test]
async fn a_response_over_the_size_cap_is_refused() {
    let fixture = start(Mode::Normal).await;
    let source = HttpSource::new(&fixture.base, options(60_000, 1000)).unwrap();
    assert!(matches!(source.lessons().await, Err(SourceError::Invalid(_))));
}

#[tokio::test]
async fn a_redirect_to_another_origin_is_not_followed() {
    let fixture = start(Mode::Redirect).await;
    let source = HttpSource::new(&fixture.base, options(60_000, 4 << 20)).unwrap();
    let error = source.lessons().await.unwrap_err();
    assert!(matches!(error, SourceError::Unavailable(_)), "{error}");
    assert!(!error.to_string().contains("example.invalid"), "the address is not echoed");
}

#[tokio::test]
async fn a_slow_or_failing_site_gives_an_error_and_not_a_hang() {
    let slow = start(Mode::Slow).await;
    let mut quick = options(60_000, 4 << 20);
    quick.timeout = Duration::from_millis(300);
    let source = HttpSource::new(&slow.base, quick).unwrap();
    let started = std::time::Instant::now();
    assert!(matches!(source.lessons().await, Err(SourceError::Unavailable(_))));
    assert!(started.elapsed() < Duration::from_secs(3));

    let broken = start(Mode::Broken).await;
    let source = HttpSource::new(&broken.base, options(60_000, 4 << 20)).unwrap();
    let error = source.lessons().await.unwrap_err();
    assert!(error.to_string().contains("500"), "{error}");
}

#[tokio::test]
async fn plain_http_is_refused_for_a_real_host() {
    assert!(HttpSource::new("http://example.org", HttpOptions::default()).is_ok(), "the client is built; requests fail at send time");
    let source = HttpSource::new("http://example.org", HttpOptions::default()).unwrap();
    assert!(matches!(source.lessons().await, Err(SourceError::Unavailable(_))));
}
