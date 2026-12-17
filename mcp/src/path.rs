// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! Learning paths: validation that follows the app, and the link that opens a path in the app.
//!
//! The rules here are those of `src/engine/guided-path.ts` (`PATH_LIMITS`, the `slug`,
//! `languageCode` and `task` patterns, `pathFileSchema`, `tidy`). The shared test vectors in
//! `tests/vectors/path-files.json` are read by this crate's tests and by the app's Vitest suite,
//! which is how the two programs are kept in agreement.

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value, json};

use crate::model::{is_language_code, is_slug};
use crate::text::{code_point_len, tidy, trim_js, utf16_len};

/// `PATH_LIMITS` of the app.
pub const MAX_STEPS: usize = 30;
pub const MAX_TITLE: usize = 80;
pub const MAX_TASK: usize = 200;
/// A link longer than this is refused: chat programs and browsers cut long addresses.
pub const MAX_LINK_CHARS: usize = 8000;
/// Problems listed in one answer.
const MAX_PROBLEMS: usize = 50;

pub const FORMAT: &str = "agir-path";

/// The same names as `UiLocale::as_str`, in the order of `UI_LOCALES` in the app.
pub const UI_LOCALE_NAMES: [&str; 7] = ["ku-kurmanji", "ku-sorani", "ku-zazaki", "tr", "ar", "fa", "en"];

/// The interface languages of the app (`UI_LOCALES` in `src/i18n/config.ts`) a link can open in.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize, JsonSchema)]
pub enum UiLocale {
    #[default]
    #[serde(rename = "en")]
    En,
    #[serde(rename = "tr")]
    Tr,
    #[serde(rename = "ku-kurmanji")]
    KuKurmanji,
    #[serde(rename = "ku-sorani")]
    KuSorani,
    #[serde(rename = "ku-zazaki")]
    KuZazaki,
    #[serde(rename = "ar")]
    Ar,
    #[serde(rename = "fa")]
    Fa,
}

impl UiLocale {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::En => "en",
            Self::Tr => "tr",
            Self::KuKurmanji => "ku-kurmanji",
            Self::KuSorani => "ku-sorani",
            Self::KuZazaki => "ku-zazaki",
            Self::Ar => "ar",
            Self::Fa => "fa",
        }
    }
}

/// One step as the path file holds it (`fileStep` in the app). Field order is the order of the
/// app's schema, so the JSON is the same text the app would write.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum FileStep {
    Lesson {
        language: String,
        #[serde(rename = "ref")]
        reference: String,
    },
    Book {
        language: String,
        #[serde(rename = "ref")]
        reference: String,
    },
    Video {
        #[serde(rename = "ref")]
        reference: String,
    },
    Task {
        text: String,
    },
}

/// A path file: `{"format":"agir-path","version":1,"title":…,"language":…,"steps":[…]}`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
pub struct PathFile {
    pub format: &'static str,
    pub version: u8,
    pub title: String,
    pub language: String,
    pub steps: Vec<FileStep>,
}

impl PathFile {
    /// The compact JSON text that goes into the link.
    pub fn to_json(&self) -> String {
        // A struct of strings and numbers always serialises.
        serde_json::to_string(self).unwrap_or_default()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub enum ProblemKind {
    /// The input breaks a rule of the path file format.
    Schema,
    /// The input is well formed but points at something the school does not have.
    Reference,
}

/// One thing wrong with a path, with where it is.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, JsonSchema)]
pub struct Problem {
    pub kind: ProblemKind,
    /// Where, for example `steps[2].ref` or `title`.
    pub path: String,
    pub message: String,
}

impl Problem {
    pub fn schema(path: impl Into<String>, message: impl Into<String>) -> Self {
        Self { kind: ProblemKind::Schema, path: path.into(), message: message.into() }
    }

    pub fn reference(path: impl Into<String>, message: impl Into<String>) -> Self {
        Self { kind: ProblemKind::Reference, path: path.into(), message: message.into() }
    }
}

/// What reading a path file gives: the file as the app would read it, or the problems.
#[derive(Debug)]
pub struct Validated {
    pub file: Option<PathFile>,
    pub problems: Vec<Problem>,
    /// Fields the app would silently drop (it ignores unknown keys), for example a stray `learner`.
    pub ignored_fields: Vec<String>,
}

struct Collector {
    problems: Vec<Problem>,
}

impl Collector {
    fn add(&mut self, path: &str, message: impl Into<String>) {
        if self.problems.len() < MAX_PROBLEMS {
            self.problems.push(Problem::schema(path, message));
        }
    }

    /// `z.string().trim()` followed by length checks, counted in code points as zod 4 does.
    fn text(&mut self, object: &Map<String, Value>, key: &str, path: &str, max: usize, what: &str) -> Option<String> {
        match object.get(key) {
            None | Some(Value::Null) => {
                self.add(path, format!("{what} is required"));
                None
            }
            Some(Value::String(raw)) => {
                let text = trim_js(raw);
                let length = code_point_len(text);
                if length == 0 {
                    self.add(path, format!("{what} must not be empty"));
                    None
                } else if length > max {
                    self.add(path, format!("{what} is {length} characters; the limit is {max}"));
                    None
                } else {
                    Some(text.to_owned())
                }
            }
            Some(_) => {
                self.add(path, format!("{what} must be a string"));
                None
            }
        }
    }

    /// A language code or an id: lower-case letters, digits and hyphens, not starting with a hyphen.
    fn code(&mut self, object: &Map<String, Value>, key: &str, path: &str, language: bool) -> Option<String> {
        let (what, limit) = if language { ("a language code", "2 to 32") } else { ("an id", "1 to 64") };
        match object.get(key) {
            None | Some(Value::Null) => {
                self.add(path, format!("{path} is required"));
                None
            }
            Some(Value::String(text)) => {
                let valid = if language { is_language_code(text) } else { is_slug(text) };
                if valid {
                    Some(text.clone())
                } else {
                    self.add(
                        path,
                        format!(
                            "must be {what}: {limit} characters, lower-case letters, digits and hyphens, starting with a letter or digit"
                        ),
                    );
                    None
                }
            }
            Some(_) => {
                self.add(path, format!("{path} must be a string"));
                None
            }
        }
    }
}

fn note_unknown(object: &Map<String, Value>, known: &[&str], prefix: &str, ignored: &mut Vec<String>) {
    for key in object.keys() {
        if !known.contains(&key.as_str()) && ignored.len() < MAX_PROBLEMS {
            ignored.push(format!("{prefix}{key}"));
        }
    }
}

/// Reads a path file the way `pathFileSchema` does: the same fields, the same limits, unknown
/// keys ignored, text trimmed.
pub fn validate_file(value: &Value) -> Validated {
    let mut c = Collector { problems: Vec::new() };
    let mut ignored = Vec::new();
    let Some(object) = value.as_object() else {
        c.add("", "a path file must be a JSON object");
        return Validated { file: None, problems: c.problems, ignored_fields: ignored };
    };
    note_unknown(object, &["format", "version", "title", "language", "steps"], "", &mut ignored);

    if object.get("format").and_then(Value::as_str) != Some(FORMAT) {
        c.add("format", format!("format must be \"{FORMAT}\""));
    }
    // JavaScript reads 1, 1.0 and 1e0 as the same number.
    if object.get("version").and_then(Value::as_f64) != Some(1.0) {
        c.add("version", "version must be 1");
    }
    let title = c.text(object, "title", "title", MAX_TITLE, "the title");
    let language = c.code(object, "language", "language", true);

    let mut steps = Vec::new();
    match object.get("steps") {
        Some(Value::Array(list)) => {
            if list.len() > MAX_STEPS {
                c.add("steps", format!("a path has {} steps; the limit is {MAX_STEPS}", list.len()));
            }
            for (index, item) in list.iter().enumerate().take(MAX_STEPS + MAX_PROBLEMS) {
                if let Some(step) = validate_step(item, index, &mut c, &mut ignored) {
                    steps.push(step);
                }
            }
        }
        _ => c.add("steps", "steps must be a list"),
    }

    let file = match (c.problems.is_empty(), title, language) {
        (true, Some(title), Some(language)) => Some(PathFile { format: FORMAT, version: 1, title, language, steps }),
        _ => None,
    };
    Validated { file, problems: c.problems, ignored_fields: ignored }
}

fn validate_step(item: &Value, index: usize, c: &mut Collector, ignored: &mut Vec<String>) -> Option<FileStep> {
    let at = format!("steps[{index}]");
    let Some(object) = item.as_object() else {
        c.add(&at, "a step must be an object");
        return None;
    };
    let kind_path = format!("{at}.kind");
    let kind = object.get("kind").and_then(Value::as_str);
    match kind {
        Some("lesson" | "book") => {
            note_unknown(object, &["kind", "language", "ref"], &format!("{at}."), ignored);
            let language = c.code(object, "language", &format!("{at}.language"), true);
            let reference = c.code(object, "ref", &format!("{at}.ref"), false);
            let (language, reference) = (language?, reference?);
            Some(if kind == Some("lesson") { FileStep::Lesson { language, reference } } else { FileStep::Book { language, reference } })
        }
        Some("video") => {
            note_unknown(object, &["kind", "ref"], &format!("{at}."), ignored);
            c.code(object, "ref", &format!("{at}.ref"), false).map(|reference| FileStep::Video { reference })
        }
        Some("task") => {
            note_unknown(object, &["kind", "text"], &format!("{at}."), ignored);
            c.text(object, "text", &format!("{at}.text"), MAX_TASK, "the task text").map(|text| FileStep::Task { text })
        }
        Some(other) => {
            let shown: String = other.chars().take(30).collect();
            c.add(&kind_path, format!("unknown step kind \"{shown}\"; use lesson, book, video or task"));
            None
        }
        None => {
            c.add(&kind_path, "a step needs a kind: lesson, book, video or task");
            None
        }
    }
}

/* ------------------------------------------------------------------ building */

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub enum StepKind {
    Lesson,
    Book,
    Video,
    Task,
}

/// One step the assistant asks for.
#[derive(Debug, Clone, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub struct StepInput {
    /// `lesson`, `book`, `video` or `task`.
    pub kind: StepKind,
    /// For `lesson` and `book`: the content language code, for example `ku-kurmanji`.
    pub language: Option<String>,
    /// For `lesson`, `book` and `video`: the id from `search_content`.
    #[serde(rename = "ref")]
    pub reference: Option<String>,
    /// For `task`: what the learner does away from the screen, at most 200 characters.
    pub text: Option<String>,
}

fn has_control(text: &str) -> bool {
    text.chars().any(char::is_control)
}

/// Turns what an assistant asked for into a path file, with the rules of the app. Text is tidied
/// like the app's `tidy` first (runs of white space become one space).
pub fn build_file(title: &str, language: &str, steps: &[StepInput]) -> Result<PathFile, Vec<Problem>> {
    let mut problems = Vec::new();
    if steps.is_empty() {
        problems.push(Problem::schema("steps", "a path needs at least one step"));
    }
    let title = tidy(title);
    if has_control(&title) {
        problems.push(Problem::schema("title", "the title must not contain control characters"));
    }
    // The file schema counts code points; the app's editor counts UTF-16 units. A path built here
    // stays within both, so it can also be edited in the app without hitting a limit.
    if utf16_len(&title) > MAX_TITLE {
        problems.push(Problem::schema(
            "title",
            format!("the title is too long for the app's editor: at most {MAX_TITLE} characters (an emoji counts as 2)"),
        ));
    }
    let mut values = Vec::new();
    for (index, step) in steps.iter().enumerate().take(MAX_STEPS + 1) {
        let at = format!("steps[{index}]");
        let extra = |problems: &mut Vec<Problem>, field: &str, present: bool, kind: &str| {
            if present {
                problems.push(Problem::schema(format!("{at}.{field}"), format!("a {kind} step has no \"{field}\"")));
            }
        };
        let value = match step.kind {
            StepKind::Lesson | StepKind::Book => {
                extra(&mut problems, "text", step.text.is_some(), if step.kind == StepKind::Lesson { "lesson" } else { "book" });
                json!({
                    "kind": if step.kind == StepKind::Lesson { "lesson" } else { "book" },
                    "language": step.language,
                    "ref": step.reference,
                })
            }
            StepKind::Video => {
                extra(&mut problems, "language", step.language.is_some(), "video");
                extra(&mut problems, "text", step.text.is_some(), "video");
                json!({"kind": "video", "ref": step.reference})
            }
            StepKind::Task => {
                extra(&mut problems, "language", step.language.is_some(), "task");
                extra(&mut problems, "ref", step.reference.is_some(), "task");
                let text = tidy(step.text.as_deref().unwrap_or_default());
                if has_control(&text) {
                    problems.push(Problem::schema(format!("{at}.text"), "the task text must not contain control characters"));
                }
                if utf16_len(&text) > MAX_TASK {
                    problems.push(Problem::schema(
                        format!("{at}.text"),
                        format!("the task text is too long for the app's editor: at most {MAX_TASK} characters (an emoji counts as 2)"),
                    ));
                }
                json!({"kind": "task", "text": text})
            }
        };
        values.push(value);
    }
    if steps.len() > MAX_STEPS {
        // The count is reported by `validate_file` below.
        values.truncate(MAX_STEPS);
        problems.push(Problem::schema("steps", format!("a path has {} steps; the limit is {MAX_STEPS}", steps.len())));
    }
    let candidate = json!({"format": FORMAT, "version": 1, "title": title, "language": language, "steps": values});
    let checked = validate_file(&candidate);
    problems.extend(checked.problems);
    problems.truncate(MAX_PROBLEMS);
    match (problems.is_empty(), checked.file) {
        (true, Some(file)) => Ok(file),
        _ => Err(problems),
    }
}

/* ---------------------------------------------------------------------- link */

/// `{base}/{ui_locale}/path/open#p={base64url, no padding, of the compact JSON in UTF-8}`.
pub fn encode_link(base: &str, locale: UiLocale, file: &PathFile) -> Result<String, String> {
    let fragment = encode_fragment(file);
    let link = format!("{base}/{}/path/open#p={fragment}", locale.as_str());
    let length = link.chars().count();
    if length > MAX_LINK_CHARS {
        return Err(format!(
            "the link would be {length} characters; the limit is {MAX_LINK_CHARS}. Use fewer steps or shorter task texts and build the path again."
        ));
    }
    Ok(link)
}

pub fn encode_fragment(file: &PathFile) -> String {
    URL_SAFE_NO_PAD.encode(file.to_json().as_bytes())
}

/// The JSON text a fragment (the part after `#p=`) holds, for tests and for checking a link.
pub fn decode_fragment_text(fragment: &str) -> Option<String> {
    let bytes = URL_SAFE_NO_PAD.decode(fragment.as_bytes()).ok()?;
    String::from_utf8(bytes).ok()
}

/// The same, parsed.
pub fn decode_fragment(fragment: &str) -> Option<Value> {
    serde_json::from_str(&decode_fragment_text(fragment)?).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn lesson(language: &str, id: &str) -> StepInput {
        StepInput { kind: StepKind::Lesson, language: Some(language.into()), reference: Some(id.into()), text: None }
    }

    fn task(text: &str) -> StepInput {
        StepInput { kind: StepKind::Task, language: None, reference: None, text: Some(text.into()) }
    }

    fn ok(value: Value) -> PathFile {
        let checked = validate_file(&value);
        assert!(checked.problems.is_empty(), "{:?}", checked.problems);
        checked.file.expect("file")
    }

    #[test]
    fn a_minimal_file_is_valid_and_empty_steps_are_allowed_like_in_the_app() {
        let file = ok(json!({"format": "agir-path", "version": 1, "title": " Reng ", "language": "ku-kurmanji", "steps": []}));
        assert_eq!(file.title, "Reng");
        assert!(file.steps.is_empty());
        assert_eq!(ok(json!({"format": "agir-path", "version": 1.0, "title": "t", "language": "ar", "steps": []})).version, 1);
    }

    #[test]
    fn limits_are_those_of_the_app() {
        let base = |title: String, steps: Vec<Value>| json!({"format": "agir-path", "version": 1, "title": title, "language": "ar", "steps": steps});
        assert!(validate_file(&base("a".repeat(80), vec![])).problems.is_empty());
        assert_eq!(validate_file(&base("a".repeat(81), vec![])).problems[0].path, "title");
        // The file schema counts code points (zod 4): an apple emoji is one.
        assert!(validate_file(&base("\u{1F34E}".repeat(80), vec![])).problems.is_empty());
        assert_eq!(validate_file(&base("\u{1F34E}".repeat(81), vec![])).problems[0].path, "title");
        assert_eq!(validate_file(&base("   ".into(), vec![])).problems[0].message, "the title must not be empty");
        let tasks = |n: usize| (0..n).map(|_| json!({"kind": "task", "text": "x"})).collect::<Vec<_>>();
        assert!(validate_file(&base("t".into(), tasks(30))).problems.is_empty());
        assert_eq!(validate_file(&base("t".into(), tasks(31))).problems[0].path, "steps");
        let long_task = json!({"kind": "task", "text": "x".repeat(201)});
        assert_eq!(validate_file(&base("t".into(), vec![long_task])).problems[0].path, "steps[0].text");
    }

    #[test]
    fn bad_shapes_are_reported_with_their_place() {
        let bad = json!({"format": "other", "version": 2, "title": 5, "language": "K", "steps": [
            {"kind": "podcast"}, {"kind": "lesson", "language": "ar"}, {"kind": "video", "ref": "Bad Ref"}, 7, {}]});
        let paths: Vec<_> = validate_file(&bad).problems.into_iter().map(|p| p.path).collect();
        assert_eq!(
            paths,
            ["format", "version", "title", "language", "steps[0].kind", "steps[1].ref", "steps[2].ref", "steps[3]", "steps[4].kind"]
        );
        assert!(validate_file(&json!([])).file.is_none());
        assert!(validate_file(&json!({"format": "agir-path", "version": 1, "title": "t", "language": "ar"})).file.is_none());
    }

    #[test]
    fn unknown_keys_are_ignored_like_the_app_but_reported() {
        let checked = validate_file(&json!({"format": "agir-path", "version": 1, "title": "t", "language": "ar", "learner": "Ali",
            "steps": [{"kind": "video", "ref": "x1", "doneAt": 5}]}));
        assert!(checked.problems.is_empty());
        assert_eq!(checked.ignored_fields, ["learner", "steps[0].doneAt"]);
        assert!(!checked.file.expect("file").to_json().contains("Ali"));
    }

    #[test]
    fn build_tidies_text_and_refuses_empty_paths() {
        let file = build_file("  Colours \n of the week ", "ku-kurmanji", &[lesson("ku-kurmanji", "reng"), task("count   the\ttrees")])
            .expect("built");
        assert_eq!(file.title, "Colours of the week");
        assert_eq!(file.steps[1], FileStep::Task { text: "count the trees".into() });
        let problems = build_file("t", "ar", &[]).expect_err("empty");
        assert_eq!(problems[0].path, "steps");
        assert!(build_file("", "ar", &[task("x")]).is_err());
        // The editor of the app counts UTF-16 units, so 41 emoji (82 units) are refused when building.
        assert_eq!(build_file(&"\u{1F34E}".repeat(41), "ar", &[task("x")]).expect_err("editor limit")[0].path, "title");
        assert!(build_file(&"\u{1F34E}".repeat(40), "ar", &[task("x")]).is_ok());
        assert_eq!(build_file("t", "ar", &[task(&"\u{1F34E}".repeat(101))]).expect_err("editor limit")[0].path, "steps[0].text");
        let wrong = StepInput { kind: StepKind::Video, language: Some("ar".into()), reference: Some("v".into()), text: Some("x".into()) };
        assert_eq!(build_file("t", "ar", &[wrong]).expect_err("extra fields").len(), 2);
        assert!(build_file("t", "ar", &[task("a\u{0007}b")]).is_err());
        let missing = StepInput { kind: StepKind::Book, language: Some("ar".into()), reference: None, text: None };
        assert_eq!(build_file("t", "ar", &[missing]).expect_err("no ref")[0].path, "steps[0].ref");
    }

    #[test]
    fn a_link_decodes_to_the_same_json() {
        let file =
            build_file("Şev û roj", "ku-kurmanji", &[lesson("ku-kurmanji", "reng"), task("li derve darên li hev bijmêre")]).expect("built");
        let link = encode_link("https://agirezaniste.org", UiLocale::KuKurmanji, &file).expect("link");
        let (head, fragment) = link.split_once("#p=").expect("fragment");
        assert_eq!(head, "https://agirezaniste.org/ku-kurmanji/path/open");
        assert!(!fragment.contains(['=', '+', '/']));
        let decoded = decode_fragment(fragment).expect("decodes");
        assert_eq!(decoded, serde_json::to_value(&file).expect("value"));
        assert_eq!(
            decode_fragment_text(fragment).expect("text"),
            file.to_json(),
            "the file's own JSON text is what is encoded, key order included"
        );
        assert_eq!(validate_file(&decoded).file, Some(file));
    }

    #[test]
    fn a_link_that_is_too_long_is_refused() {
        let steps: Vec<_> = (0..30).map(|_| task(&"ç".repeat(190))).collect();
        let file = build_file("t", "ar", &steps).expect("built");
        let error = encode_link("https://agirezaniste.org", UiLocale::En, &file).expect_err("too long");
        assert!(error.contains("8000"));
    }
}
