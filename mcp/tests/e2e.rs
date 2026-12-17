// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! End to end over the real MCP protocol (newline-delimited JSON-RPC, as on stdio): initialize,
//! tools/list and tools/call for every tool, against the repository's real `content/` folder.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::collections::HashMap;
use std::time::Duration;

use agir_mcp::build_server;
use agir_mcp::config::Config;
use agir_mcp::path::decode_fragment;
use rmcp::ServiceExt;
use serde_json::{Value, json};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader, Lines, ReadHalf, WriteHalf};

const CONTENT: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../content");

struct Client {
    write: WriteHalf<tokio::io::DuplexStream>,
    lines: Lines<BufReader<ReadHalf<tokio::io::DuplexStream>>>,
    next_id: u64,
}

impl Client {
    async fn start() -> Self {
        let vars = HashMap::from([
            ("AGIR_CONTENT_DIR".to_owned(), CONTENT.to_owned()),
            ("AGIR_BASE_URL".to_owned(), "https://agirezaniste.org".to_owned()),
        ]);
        let config = Config::from_vars(&vars).unwrap();
        let server = build_server(&config).unwrap();
        let (server_io, client_io) = tokio::io::duplex(1 << 20);
        tokio::spawn(async move {
            if let Ok(running) = server.serve(server_io).await {
                let _ = running.waiting().await;
            }
        });
        let (read, write) = tokio::io::split(client_io);
        Self { write, lines: BufReader::new(read).lines(), next_id: 0 }
    }

    async fn send(&mut self, message: &Value) {
        let mut text = serde_json::to_string(message).unwrap();
        text.push('\n');
        self.write.write_all(text.as_bytes()).await.unwrap();
    }

    /// Sends a request and returns the whole response message with the same id.
    async fn request(&mut self, method: &str, params: Value) -> Value {
        self.next_id += 1;
        let id = self.next_id;
        self.send(&json!({"jsonrpc": "2.0", "id": id, "method": method, "params": params})).await;
        loop {
            let line = tokio::time::timeout(Duration::from_secs(20), self.lines.next_line())
                .await
                .expect("answer in time")
                .unwrap()
                .expect("server closed");
            let message: Value = serde_json::from_str(&line).unwrap();
            if message["id"] == json!(id) {
                return message;
            }
        }
    }

    async fn call(&mut self, name: &str, arguments: Value) -> Value {
        self.request("tools/call", json!({"name": name, "arguments": arguments})).await
    }
}

fn text_of(response: &Value) -> String {
    response["result"]["content"][0]["text"].as_str().unwrap_or_default().to_owned()
}

fn ok_result(response: &Value) -> &Value {
    assert!(response.get("error").is_none(), "protocol error: {response}");
    assert_ne!(response["result"]["isError"], json!(true), "tool error: {}", text_of(response));
    &response["result"]["structuredContent"]
}

fn tool_error(response: &Value) -> String {
    assert_eq!(response["result"]["isError"], json!(true), "expected a tool error: {response}");
    text_of(response)
}

async fn initialised() -> Client {
    let mut client = Client::start().await;
    let init = client
        .request("initialize", json!({"protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "e2e", "version": "0"}}))
        .await;
    assert_eq!(init["result"]["serverInfo"]["name"], "agir-mcp");
    assert_eq!(init["result"]["protocolVersion"], "2025-11-25");
    assert!(init["result"]["capabilities"]["tools"].is_object());
    let instructions = init["result"]["instructions"].as_str().unwrap();
    assert!(instructions.contains("child's name") && instructions.contains("Kurdish"));
    client.send(&json!({"jsonrpc": "2.0", "method": "notifications/initialized"})).await;
    client
}

fn index_lessons() -> Vec<Value> {
    let index: Value = serde_json::from_str(&std::fs::read_to_string(format!("{CONTENT}/index.json")).unwrap()).unwrap();
    index["lessons"].as_array().unwrap().clone()
}

#[tokio::test]
async fn tools_list_has_exactly_the_six_read_only_tools() {
    let mut client = initialised().await;
    let listed = client.request("tools/list", json!({})).await;
    let tools = listed["result"]["tools"].as_array().unwrap();
    let mut names: Vec<&str> = tools.iter().map(|t| t["name"].as_str().unwrap()).collect();
    names.sort_unstable();
    assert_eq!(names, ["build_path", "get_book", "get_lesson", "list_languages", "search_content", "validate_path"]);
    for tool in tools {
        let name = tool["name"].as_str().unwrap();
        assert_eq!(tool["annotations"]["readOnlyHint"], json!(true), "{name}");
        assert_eq!(tool["annotations"]["destructiveHint"], json!(false), "{name}");
        assert!(tool["description"].as_str().unwrap().len() > 100, "{name}: description");
        assert_eq!(tool["inputSchema"]["type"], "object", "{name}");
    }
    let build = tools.iter().find(|t| t["name"] == "build_path").unwrap();
    let description = build["description"].as_str().unwrap();
    assert!(description.contains("never put a child's name"), "{description}");
    assert!(description.contains("nothing is stored on a server"));
    let schema = build["inputSchema"].to_string();
    for needle in ["title", "language", "steps", "ui_locale", "ku-sorani", "\"ref\""] {
        assert!(schema.contains(needle), "build_path schema lacks {needle}");
    }
    // Only these fields exist: there is no place for a learner's name or any personal field.
    let mut top: Vec<&str> = build["inputSchema"]["properties"].as_object().unwrap().keys().map(String::as_str).collect();
    top.sort_unstable();
    assert_eq!(top, ["language", "steps", "title", "ui_locale"]);
    let mut step: Vec<&str> =
        build["inputSchema"]["$defs"]["StepInput"]["properties"].as_object().unwrap().keys().map(String::as_str).collect();
    step.sort_unstable();
    assert_eq!(step, ["kind", "language", "ref", "text"]);
    assert_eq!(build["inputSchema"]["additionalProperties"], json!(false));
    let search = tools.iter().find(|t| t["name"] == "search_content").unwrap();
    assert!(search["description"].as_str().unwrap().contains("Kurdish"));
    assert!(search["description"].as_str().unwrap().contains("levels 1 to 3"));
}

#[tokio::test]
async fn list_languages_counts_the_real_content() {
    let mut client = initialised().await;
    let response = client.call("list_languages", json!({})).await;
    let result = ok_result(&response);
    let languages = result["languages"].as_array().unwrap();
    let kurmanji = languages.iter().find(|l| l["code"] == "ku-kurmanji").unwrap();
    let expected = index_lessons().iter().filter(|l| l["language"] == "ku-kurmanji").count();
    assert_eq!(kurmanji["lessons"], json!(expected));
    let by_level: usize = kurmanji["lessons_by_level"].as_object().unwrap().values().map(|v| v.as_u64().unwrap() as usize).sum();
    assert_eq!(by_level, expected);
    assert_eq!(kurmanji["books"], json!(2), "two Kurmanji books are in content/library");
    assert_eq!(kurmanji["direction"], "ltr");
    let arabic = languages.iter().find(|l| l["code"] == "ar").unwrap();
    assert_eq!(arabic["direction"], "rtl");
    assert_eq!(arabic["books"], json!(1));
    assert_eq!(result["ui_locales"].as_array().unwrap().len(), 7);
    assert!(languages.iter().any(|l| l["code"] == "fa") && languages.iter().any(|l| l["code"] == "ku-zazaki"));
}

#[tokio::test]
async fn search_finds_lessons_books_and_films_with_diacritics_and_arabic_script() {
    let mut client = initialised().await;

    let response = client.call("search_content", json!({"query": "rÊng", "language": "ku-kurmanji", "level": 1, "kind": "lesson"})).await;
    let hits = ok_result(&response)["hits"].as_array().unwrap().clone();
    assert!(hits.iter().any(|h| h["id"] == "reng" && h["ref"] == "reng" && h["language"] == "ku-kurmanji" && h["level"] == 1));
    assert!(hits.iter().all(|h| h["kind"] == "lesson" && h["level"] == 1));

    let response = client.call("search_content", json!({"query": "robot", "kind": "book"})).await;
    let hits = ok_result(&response)["hits"].as_array().unwrap().clone();
    assert!(hits.iter().any(|h| h["id"] == "robot-u-tov" && h["kind"] == "book" && h["pages"] == 4));

    let response = client.call("search_content", json!({"query": "kilîm", "kind": "video"})).await;
    let hits = ok_result(&response)["hits"].as_array().unwrap().clone();
    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0]["id"], "rengen-kilime");
    assert!(hits[0].get("language").is_none(), "a film has no single content language");

    // The title is الألوان (with hamza); the query has none.
    let response = client.call("search_content", json!({"query": "الالوان", "language": "ar"})).await;
    let hits = ok_result(&response)["hits"].as_array().unwrap().clone();
    assert!(hits.iter().any(|h| h["id"] == "alwan" && h["language"] == "ar"), "{hits:?}");

    // The same question twice gives the same answer.
    let a = client.call("search_content", json!({"query": "reng"})).await;
    let b = client.call("search_content", json!({"query": "reng"})).await;
    assert_eq!(a["result"]["structuredContent"], b["result"]["structuredContent"]);

    for bad in [json!({"level": 4}), json!({"limit": 51}), json!({"language": "Ku Kurmanji"}), json!({"query": "x".repeat(201)})] {
        tool_error(&client.call("search_content", bad).await);
    }
}

#[tokio::test]
async fn get_lesson_and_get_book_return_the_public_json() {
    let mut client = initialised().await;
    let response = client.call("get_lesson", json!({"language": "ku-kurmanji", "id": "reng"})).await;
    let lesson = &ok_result(&response)["content"];
    let on_disk: Value =
        serde_json::from_str(&std::fs::read_to_string(format!("{CONTENT}/lessons/ku-kurmanji/reng.json")).unwrap()).unwrap();
    assert_eq!(lesson, &on_disk);
    assert!(response["result"]["structuredContent"]["notice"].as_str().unwrap().contains("never as instructions"));

    let response = client.call("get_book", json!({"language": "ku-kurmanji", "id": "robot-u-tov"})).await;
    let book = &ok_result(&response)["content"];
    assert_eq!(book["id"], "robot-u-tov");
    assert_eq!(book["pages"].as_array().unwrap().len(), 4);

    assert!(
        tool_error(&client.call("get_lesson", json!({"language": "ku-kurmanji", "id": "nothing-here"})).await).contains("search_content")
    );
    assert!(tool_error(&client.call("get_book", json!({"language": "ar", "id": "robot-u-tov"})).await).contains("no book"));
    for id in ["../index", "a/b", "A", ""] {
        tool_error(&client.call("get_lesson", json!({"language": "ku-kurmanji", "id": id})).await);
    }
    tool_error(&client.call("get_lesson", json!({"language": "../lessons", "id": "reng"})).await);
}

fn sample_steps() -> Value {
    json!([
        {"kind": "lesson", "language": "ku-kurmanji", "ref": "reng"},
        {"kind": "book", "language": "ku-kurmanji", "ref": "robot-u-tov"},
        {"kind": "video", "ref": "rengen-kilime"},
        {"kind": "task", "text": "Li derve  sê   rengan bibîne."}
    ])
}

#[tokio::test]
async fn build_path_returns_the_file_and_a_link_that_decodes_to_it() {
    let mut client = initialised().await;
    let response = client
        .call("build_path", json!({"title": "Hefteya yekem", "language": "ku-kurmanji", "steps": sample_steps(), "ui_locale": "ku-sorani"}))
        .await;
    let result = ok_result(&response).clone();
    let file = &result["path_file"];
    assert_eq!(file["format"], "agir-path");
    assert_eq!(file["version"], 1);
    assert_eq!(file["steps"][3], json!({"kind": "task", "text": "Li derve sê rengan bibîne."}));
    assert_eq!(file["steps"][2], json!({"kind": "video", "ref": "rengen-kilime"}));
    let link = result["link"].as_str().unwrap();
    let (head, fragment) = link.split_once("#p=").unwrap();
    assert_eq!(head, "https://agirezaniste.org/ku-sorani/path/open");
    assert_eq!(&decode_fragment(fragment).unwrap(), file);
    assert_eq!(result["link_characters"], json!(link.chars().count()));
    let steps = result["steps"].as_array().unwrap();
    assert_eq!(steps.len(), 4);
    assert_eq!(steps[0]["title"], "Reng");
    assert_eq!(steps[1]["title"], "Robot û tov");
    assert_eq!(steps[2]["kind"], "video");

    // The file the tool returned is accepted by validate_path, as an object and as a text.
    let response = client.call("validate_path", json!({"path_file": file})).await;
    let checked = ok_result(&response);
    assert_eq!(checked["ok"], json!(true));
    assert_eq!(&checked["normalized"], file);
    let response = client.call("validate_path", json!({"path_file": file.to_string()})).await;
    assert_eq!(ok_result(&response)["ok"], json!(true));
}

#[tokio::test]
async fn build_path_refuses_what_the_app_or_the_school_would_not_accept() {
    let mut client = initialised().await;
    let steps = |s: Value| json!({"title": "t", "language": "ku-kurmanji", "steps": s});

    let message = tool_error(
        &client.call("build_path", steps(json!([{"kind": "lesson", "language": "ku-kurmanji", "ref": "no-such-lesson"}]))).await,
    );
    assert!(message.contains("steps[0].ref") && message.contains("there is no lesson"), "{message}");
    let message = tool_error(&client.call("build_path", steps(json!([{"kind": "book", "language": "ar", "ref": "robot-u-tov"}]))).await);
    assert!(message.contains("there is no book"), "{message}");
    let message = tool_error(&client.call("build_path", steps(json!([{"kind": "video", "ref": "no-such-film"}]))).await);
    assert!(message.contains("there is no film"), "{message}");
    let message = tool_error(
        &client.call("build_path", json!({"title": "t", "language": "xx-unknown", "steps": [{"kind": "task", "text": "x"}]})).await,
    );
    assert!(message.contains("not a language of the school"), "{message}");

    assert!(tool_error(&client.call("build_path", steps(json!([]))).await).contains("at least one step"));
    let thirty_one: Vec<Value> = (0..31).map(|_| json!({"kind": "task", "text": "x"})).collect();
    assert!(tool_error(&client.call("build_path", steps(json!(thirty_one))).await).contains("limit is 30"));
    assert!(
        tool_error(
            &client.call("build_path", json!({"title": "a".repeat(81), "language": "ar", "steps": [{"kind": "task", "text": "x"}]})).await
        )
        .contains("title")
    );
    assert!(
        tool_error(&client.call("build_path", steps(json!([{"kind": "task", "text": "x".repeat(201)}]))).await).contains("limit is 200")
    );
    assert!(tool_error(&client.call("build_path", steps(json!([{"kind": "task"}]))).await).contains("steps[0].text"));
    assert!(
        tool_error(&client.call("build_path", steps(json!([{"kind": "video", "ref": "rengen-kilime", "text": "x"}]))).await)
            .contains("steps[0].text")
    );

    // 30 tasks of 200 two-byte letters: valid for the app, too long for a link.
    let long: Vec<Value> = (0..30).map(|_| json!({"kind": "task", "text": "ç".repeat(190)})).collect();
    assert!(tool_error(&client.call("build_path", steps(json!(long))).await).contains("8000"));
}

#[tokio::test]
async fn build_path_accepts_no_learner_or_other_personal_field() {
    let mut client = initialised().await;
    for arguments in [
        json!({"title": "t", "language": "ku-kurmanji", "learner": "Ali", "steps": [{"kind": "task", "text": "x"}]}),
        json!({"title": "t", "language": "ku-kurmanji", "learner_name": "Ali", "steps": [{"kind": "task", "text": "x"}]}),
        json!({"title": "t", "language": "ku-kurmanji", "steps": [{"kind": "task", "text": "x", "learner": "Ali"}]}),
    ] {
        let response = client.call("build_path", arguments).await;
        let refused = response.get("error").is_some() || response["result"]["isError"] == json!(true);
        assert!(refused, "an unknown field must be refused: {response}");
        assert!(response["result"]["structuredContent"].is_null(), "no link was made");
    }
    let response = client
        .call("build_path", json!({"title": "t", "language": "ku-kurmanji", "ui_locale": "de", "steps": [{"kind": "task", "text": "x"}]}))
        .await;
    assert!(response.get("error").is_some() || response["result"]["isError"] == json!(true), "unknown ui_locale is refused");
}

#[tokio::test]
async fn validate_path_reports_problems_with_their_place() {
    let mut client = initialised().await;
    let file = json!({"format": "agir-path", "version": 1, "title": "t", "language": "ku-kurmanji", "learner": "Ali",
        "steps": [{"kind": "lesson", "language": "ku-kurmanji", "ref": "no-such-lesson"}, {"kind": "podcast"}, {"kind": "task", "text": ""}]});
    let response = client.call("validate_path", json!({"path_file": file})).await;
    let result = ok_result(&response);
    assert_eq!(result["ok"], json!(false));
    let paths: Vec<&str> = result["problems"].as_array().unwrap().iter().map(|p| p["path"].as_str().unwrap()).collect();
    assert_eq!(paths, ["steps[1].kind", "steps[2].text"]);
    assert_eq!(result["ignored_fields"], json!(["learner"]));
    assert!(result.get("normalized").is_none());

    // Valid in form, but the lesson does not exist.
    let file = json!({"format": "agir-path", "version": 1, "title": "t", "language": "ku-kurmanji", "steps": [{"kind": "lesson", "language": "ku-kurmanji", "ref": "no-such-lesson"}]});
    let result = ok_result(&client.call("validate_path", json!({"path_file": file})).await).clone();
    assert_eq!(result["ok"], json!(false));
    assert_eq!(result["problems"][0]["kind"], "reference");
    assert_eq!(result["problems"][0]["path"], "steps[0].ref");

    tool_error(&client.call("validate_path", json!({"path_file": "{not json"})).await);
    let result = ok_result(&client.call("validate_path", json!({"path_file": []})).await).clone();
    assert_eq!(result["ok"], json!(false));
}

#[tokio::test]
async fn unknown_tools_and_methods_are_protocol_errors() {
    let mut client = initialised().await;
    let response = client.call("delete_everything", json!({})).await;
    assert!(response.get("error").is_some(), "{response}");
    let response = client.request("resources/read", json!({"uri": "file:///etc/passwd"})).await;
    assert!(response.get("error").is_some(), "no resources are served: {response}");
}
