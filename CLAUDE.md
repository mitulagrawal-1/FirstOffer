## Mandatory Skill Check
Before writing or editing code, check all available skills and plugin tools.
If any skill or plugin applies to the task, invoke it first before coding.

Skills that usually apply here:
- New or reshaped UI (frontend/*.html, base.css): frontend-design while building, unslop to remove anything that looks AI-generated (keeping DESIGN.md's system), then ui-design-review:ui-review on the result
- Any code change: ponytail (smallest complete change); review with ponytail-review or code-review before committing
- Charts, meters or stat tiles: dataviz
- Gemini or other LLM calls: claude-api only when a Claude model is involved; this app uses users' own Gemini keys

## Elephant-Goldfish (EGM) stays on
For a new feature or a change across several files, before coding ask user if this needs to be implemented:
If yes then implement the following: 
1. Elephant: draft a short design spec in docs/ (what, why, data, API, limits, how it is tested).
2. Goldfish: have it reviewed by fresh-context EGM reviewer agents (egm:egm-zoom-out, egm:egm-design, egm:egm-implementation-readiness, egm:egm-codebase-details), passing only the spec path, not the conversation.
3. Fix what they find, show the user the spec and findings, and implement.
Small fixes and one-file changes skip this. The /egm skills can only be started by the user typing /egm.
