// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! The shared path-file vectors (`tests/vectors/path-files.json`). The app's Vitest suite reads the
//! same file (`src/engine/__tests__/mcp-vectors.test.ts`); together the two tests keep the Rust
//! validator and the app's `pathFileSchema` in agreement.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use agir_mcp::path::{decode_fragment_text, encode_fragment, validate_file};
use serde_json::Value;

fn vectors() -> Value {
    let text = std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/tests/vectors/path-files.json")).expect("vector file");
    serde_json::from_str(&text).expect("vector file is JSON")
}

#[test]
fn every_valid_vector_is_accepted_and_read_as_the_app_reads_it() {
    let vectors = vectors();
    let list = vectors["valid"].as_array().expect("valid list");
    assert!(list.len() >= 15);
    for vector in list {
        let name = vector["name"].as_str().expect("name");
        let checked = validate_file(&vector["file"]);
        assert!(checked.problems.is_empty(), "{name}: {:?}", checked.problems);
        let file = checked.file.unwrap_or_else(|| panic!("{name}: no file"));
        assert_eq!(serde_json::to_value(&file).unwrap(), vector["normalized"], "{name}: normalized form");
        let fragment = vector["fragment"].as_str().expect("fragment");
        assert_eq!(encode_fragment(&file), fragment, "{name}: link fragment");
        assert_eq!(decode_fragment_text(fragment).unwrap(), file.to_json(), "{name}: fragment text");
        // Reading the normalized form again changes nothing.
        let again = validate_file(&vector["normalized"]);
        assert_eq!(again.file.as_ref(), Some(&file), "{name}: idempotent");
        assert!(again.ignored_fields.is_empty(), "{name}: normalized form has no unknown fields");
    }
}

#[test]
fn every_invalid_vector_is_rejected_where_expected() {
    let vectors = vectors();
    let list = vectors["invalid"].as_array().expect("invalid list");
    assert!(list.len() >= 50);
    for vector in list {
        let name = vector["name"].as_str().expect("name");
        let checked = validate_file(&vector["file"]);
        assert!(checked.file.is_none(), "{name}: accepted");
        assert!(!checked.problems.is_empty(), "{name}: no problem reported");
        if let Some(expected) = vector.get("problemPaths") {
            let paths: Vec<&str> = checked.problems.iter().map(|p| p.path.as_str()).collect();
            let expected: Vec<&str> = expected.as_array().expect("paths").iter().map(|p| p.as_str().expect("path")).collect();
            assert_eq!(paths, expected, "{name}");
        }
    }
}
