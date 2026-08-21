# Security policy

## Reporting a vulnerability

Please do not disclose exploitable vulnerabilities in a public issue. Use
GitHub's private vulnerability reporting for this repository when available,
or contact the maintainer through the profile linked on the repository.

Include the affected version, reproduction steps, impact, and any suggested
mitigation. You should receive an acknowledgement within seven days.

## Scope

Luma is a local application. Security-sensitive areas include file upload
validation, archive names, path handling, loopback binding, CORS, temporary
files, image-decoder inputs, and preservation of source photos.
