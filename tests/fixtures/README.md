# Test fixtures for credits

Not content. These invented books carry third-party provenance records so the end-to-end tests can
check the "Where this comes from" panel, the credits page, printing and right-to-left layout before
the founders choose the first real works. They are read only by a build made with
`AGIR_E2E_FIXTURES=1` (see `src/content/library.ts`); a normal build never contains them. Every
title, name and address here is made up (example.org); none is a real work. Titles and
descriptions are written in the book's language, so the language-purity tests still hold.
