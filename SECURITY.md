# Security

Drawcula renders pixels in the browser from a WebAssembly module. It does not run a server beyond the local preview in `run.sh`, and it does not collect accounts or secrets.

Blood is pre-alpha. Do not treat Drawcula as a hardened production service.

## Report a problem

Report security issues through [GitHub issues](https://github.com/FrancescoXX/drawcula/issues). If the report includes a private exploit or secret, say that in the issue and leave out the sensitive details until a maintainer can follow up.

Please include:

- the Drawcula version or commit
- the Blood compiler version
- what you ran
- what happened

## Supported versions

| Version | Supported |
| --- | --- |
| 0.2.x | Yes |
| 0.1.x | No |
