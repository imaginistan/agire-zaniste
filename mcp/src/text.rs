// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! Small text helpers shared by search and path validation.
//!
//! Two jobs live here. `fold` makes text comparable for search (case, diacritics and a few
//! Arabic-script spelling variants are removed). `tidy`, `trim_js`, `code_point_len` and `utf16_len` reproduce
//! exactly what the app's TypeScript does with a string (`src/engine/guided-path.ts`), so that a
//! limit such as "80 characters" means the same number in both programs.

use unicode_normalization::UnicodeNormalization;
use unicode_normalization::char::is_combining_mark;

/// True for the characters JavaScript treats as white space (`\s`, `String.prototype.trim`).
///
/// This is not the same set as `char::is_whitespace`: JavaScript counts U+FEFF and does not count
/// U+0085.
pub fn is_js_space(c: char) -> bool {
    matches!(
        c,
        '\t' | '\n' | '\u{000B}' | '\u{000C}' | '\r' | ' ' | '\u{00A0}' | '\u{1680}' | '\u{2000}'
            ..='\u{200A}' | '\u{2028}' | '\u{2029}' | '\u{202F}' | '\u{205F}' | '\u{3000}' | '\u{FEFF}'
    )
}

/// `text.trim()` as JavaScript does it.
pub fn trim_js(text: &str) -> &str {
    text.trim_matches(is_js_space)
}

/// The length JavaScript reports for a string (`text.length`): UTF-16 code units. The app's
/// editor (`createPath`, `addStep`) checks its limits with it.
pub fn utf16_len(text: &str) -> usize {
    text.encode_utf16().count()
}

/// The length zod 4 checks `.min()` and `.max()` against: Unicode code points (a character outside
/// the Basic Multilingual Plane, such as an emoji, counts once). `pathFileSchema` uses it.
pub fn code_point_len(text: &str) -> usize {
    text.chars().count()
}

/// `tidy` of the app: runs of white space become one space and the ends are trimmed.
pub fn tidy(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut pending_space = false;
    for c in text.chars() {
        if is_js_space(c) {
            pending_space = true;
        } else {
            if pending_space && !out.is_empty() {
                out.push(' ');
            }
            pending_space = false;
            out.push(c);
        }
    }
    out
}

/// Maps one character to its search form; `None` drops it.
fn fold_char(c: char, out: &mut String) {
    if is_combining_mark(c) {
        return;
    }
    match c {
        // Arabic-script letters that keyboards and writers use interchangeably.
        '\u{0643}' => out.push('\u{06A9}'),              // Arabic kaf -> Persian/Sorani kaf
        '\u{064A}' | '\u{0649}' => out.push('\u{06CC}'), // Arabic yeh, alef maksura -> Persian yeh
        '\u{0629}' | '\u{06C0}' => out.push('\u{0647}'), // teh marbuta, heh with yeh -> heh
        '\u{0640}' | '\u{200C}' | '\u{200D}' | '\u{200E}' | '\u{200F}' => {} // tatweel, joiners, marks
        // Digits of the Arabic and Persian scripts.
        '\u{0660}'..='\u{0669}' => out.push(char::from(b'0' + (c as u32 - 0x0660) as u8)),
        '\u{06F0}'..='\u{06F9}' => out.push(char::from(b'0' + (c as u32 - 0x06F0) as u8)),
        // Latin letters that do not decompose.
        '\u{0131}' => out.push('i'), // dotless i of Turkish
        '\u{00DF}' => out.push_str("ss"),
        '\u{00F8}' => out.push('o'),
        '\u{0111}' => out.push('d'),
        '\u{0142}' => out.push('l'),
        '\u{00E6}' => out.push_str("ae"),
        '\u{0153}' => out.push_str("oe"),
        _ => out.extend(c.to_lowercase()),
    }
}

/// Search form of a text: decomposed, lower case, without accents and Arabic vowel marks, with the
/// common Arabic-script spelling variants unified. Deterministic and independent of the locale.
pub fn fold(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for c in text.nfd() {
        fold_char(c, &mut out);
    }
    // Lower-casing can create new combining marks (for example U+0130 gives i + U+0307).
    if out.chars().any(is_combining_mark) {
        let again: String = out.nfd().filter(|c| !is_combining_mark(*c)).collect();
        return again;
    }
    out
}

/// Words of an already folded text: maximal runs of letters and digits.
pub fn tokens(folded: &str) -> Vec<&str> {
    folded.split(|c: char| !c.is_alphanumeric()).filter(|t| !t.is_empty()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fold_removes_kurdish_and_turkish_diacritics() {
        assert_eq!(fold("Şêr û Çîrok"), "ser u cirok");
        assert_eq!(fold("ÊÎÛŞÇêîûşç"), "eiusceiusc");
        assert_eq!(fold("Işık ığdır İstanbul"), "isik igdir istanbul");
    }

    #[test]
    fn fold_unifies_arabic_script_variants() {
        // Arabic kaf and yeh against the Persian/Sorani letters, with vowel marks removed.
        assert_eq!(fold("كتاب"), fold("کتاب"));
        assert_eq!(fold("عربي"), fold("عربی"));
        assert_eq!(fold("الأَلْوَان"), fold("الالوان"));
        assert_eq!(fold("الأرقام ١–٥"), fold("الارقام 1–5"));
        assert_eq!(fold("ڕەنگەکان"), "ڕەنگەکان");
    }

    #[test]
    fn tidy_matches_the_app() {
        assert_eq!(tidy("  a \t b\n\nc  "), "a b c");
        assert_eq!(tidy("\u{FEFF}x\u{00A0}\u{00A0}y"), "x y");
        // U+0085 is white space for Rust but not for JavaScript.
        assert_eq!(tidy("a\u{0085}b"), "a\u{0085}b");
        assert_eq!(tidy(""), "");
    }

    #[test]
    fn lengths_are_counted_the_way_the_app_counts_them() {
        assert_eq!(utf16_len("abc"), 3);
        assert_eq!(utf16_len("ê"), 1);
        assert_eq!(utf16_len("\u{1F34E}"), 2);
        assert_eq!(code_point_len("\u{1F34E}"), 1);
        assert_eq!(code_point_len("ê"), 1);
    }

    #[test]
    fn tokens_split_on_punctuation() {
        assert_eq!(tokens("rengen-kilime, 1/2"), vec!["rengen", "kilime", "1", "2"]);
    }
}
