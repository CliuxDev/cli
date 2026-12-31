# Security

## Tell us

Write to **security@cliux.com**. Please do not open a public issue for it. Say what you did, what happened and what you expected; a short text is enough. We answer every report.

Useful to report here:

- a folder or a file from somebody else that makes `cliux` read, write or send something outside that folder;
- a website, or a plugin in `plugins dev`, that reaches the page around it, your files or your network;
- text from a file or an answer that steers the terminal;
- a secret that is shown, written down or sent to an address you did not name.

A problem of the Cliux product itself goes to the same address.

## Which version is safe

The latest one. Older versions get no corrections of their own.

## How a version is made

It is built from this repository by GitHub Actions and published to npm by a trusted publisher, with a provenance statement you can check with `npm audit signatures`. A person confirms every version with a second factor. There is no npm token that could be stolen, and nothing runs when the package is installed.

## When a version is bad

1. A corrected version goes out under a new number. A number is never used twice.
2. The bad one is marked with `npm deprecate`, with a sentence that says which version to take. That sentence is shown to everybody who installs it.
3. The newest tag is moved off it at once, before the correction is ready.
4. The changelog says what was wrong and who has to do something.
