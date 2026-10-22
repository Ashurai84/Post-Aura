# PostAura Engineering Principles

Engineering decisions must support the North Star: help users turn invisible expertise into visible authority.

## Principles

- One source of truth.
- Composition over duplication.
- Readable over clever.
- Performance before decoration.
- Accessibility by default.
- Every abstraction must earn its place.
- Every dependency must justify itself.
- Reuse real product components instead of recreating marketing versions.
- Do not leave dead code, unused files, unused imports, TODOs, or commented-out code.
- Do not delete working code before the replacement compiles.
- Keep phases small enough to review.

## Implementation Safety

Work on a dedicated branch. Make small, reviewable changes. Verify after each phase. If a phase fails, revert that phase instead of reshaping unrelated work.

## Verification

Run type checking and build after each implementation phase. Run lint when a real lint script exists. Manual review must cover keyboard focus, responsive layout, reduced motion, and conversion paths.

## Landing Redesign Rules

The landing page must sell the outcome, not the workflow alone. It must use real product primitives in read-only mode. It must not create fake screenshots, fake editor windows, fake testimonials, or fake urgency.
