// Agirê Zanistê — Open digital school for stateless and endangered languages
// Copyright (C) 2026 Esat Kaya & Ahmet Argiş
// Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
// and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
// SPDX-License-Identifier: AGPL-3.0-or-later

//! The `agir-mcp` program: `agir-mcp stdio` or `agir-mcp http`.

use std::process::ExitCode;

use agir_mcp::config::Config;
use agir_mcp::{build_server, transport};

const USAGE: &str = "\
agir-mcp: read-only MCP server for the public content of Agirê Zanistê

Usage:
  agir-mcp stdio     talk MCP over standard input and output (for desktop assistants)
  agir-mcp http      serve MCP over streamable HTTP at /mcp (127.0.0.1, port from PORT)
  agir-mcp --help | --version

Settings come from environment variables; see mcp/README.md.";

#[tokio::main]
async fn main() -> ExitCode {
    let mut args = std::env::args().skip(1);
    let command = args.next();
    if args.next().is_some() {
        eprintln!("{USAGE}");
        return ExitCode::from(2);
    }
    match command.as_deref() {
        Some("--help" | "-h") => {
            println!("{USAGE}");
            return ExitCode::SUCCESS;
        }
        Some("--version" | "-V") => {
            println!("agir-mcp {}", env!("CARGO_PKG_VERSION"));
            return ExitCode::SUCCESS;
        }
        Some("stdio" | "http") => {}
        _ => {
            eprintln!("{USAGE}");
            return ExitCode::from(2);
        }
    }

    let config = match Config::from_env() {
        Ok(config) => config,
        Err(message) => {
            eprintln!("agir-mcp: {message}");
            return ExitCode::from(2);
        }
    };
    // Logs go to standard error: standard output carries the protocol in stdio mode.
    tracing_subscriber::fmt().with_max_level(config.log_level).with_writer(std::io::stderr).with_ansi(false).init();

    let server = match build_server(&config) {
        Ok(server) => server,
        Err(message) => {
            eprintln!("agir-mcp: {message}");
            return ExitCode::from(1);
        }
    };
    let outcome = if command.as_deref() == Some("stdio") {
        transport::serve_stdio(server).await.map_err(|e| e.to_string())
    } else {
        transport::serve_http(&config, server).await.map_err(|e| e.to_string())
    };
    match outcome {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("agir-mcp: {message}");
            ExitCode::from(1)
        }
    }
}
