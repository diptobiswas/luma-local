# Quality score

MVP assessment after automated and manual verification.

| Area | Target | Current risk |
| --- | ---: | --- |
| Product clarity | 5/5 | Import, per-photo crop, edit, batch apply, and ZIP export form one focused workflow. |
| Architecture | 4/5 | UI, API, and image pipeline are isolated and documented. |
| Privacy and safety | 5/5 | Loopback-only processing, bounded uploads, and source integrity are verified. |
| Reliability | 4/5 | Automated pipeline tests and one real Sony ARW pass; camera diversity remains. |
| Test coverage | 4/5 | 18 backend and 4 frontend tests plus browser integration cover the MVP. |
| Accessibility | 4/5 | Semantic labels, visible keyboard focus, and responsive crop layouts passed. |
| Distribution | 3/5 | Double-click launcher works; signed standalone packaging remains future work. |

## Known debt

- Validate behavior across representative Sony camera models and bit depths.
- Add cancellation and user-visible partial-failure recovery for long batches.
- Add persistent project recipes only after defining a portable format.
- Package and sign a one-click desktop distribution.

Track actionable follow-up in `docs/exec-plans/tech-debt-tracker.md`.
