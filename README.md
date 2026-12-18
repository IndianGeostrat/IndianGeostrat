# Geostrat AI — Social Links Package

Contents of this archive:

- `social-links.css` — Drop-in styles for the social links bar (uses your workspace's `--border-color`, `--bg-surface`, and `--accent-primary` CSS variables, plus `prefers-reduced-motion` support).
- `social-links.html` — Drop-in `<nav class="social-links">` markup with inline SVGs and official brand colors in priority order:
  1. LinkedIn (`#0A66C2`) — `https://www.linkedin.com/in/indian-geostrat-9bb09544a/`
  2. Instagram (gradient `#FCAF45`, `#F77737`, `#FD1D1D`, `#C13584`, `#833AB4`) — `https://www.instagram.com/indiangeostrat`
  3. Facebook (`#1877F2`) — `https://www.facebook.com/profile.php?id=61595565689675`
- `icons/linkedin.svg`, `icons/instagram.svg`, `icons/facebook.svg` — Standalone SVG icon files.
- `preview.html` — Standalone preview page with a light/dark theme toggle (keep it in the same folder as `social-links.css`).
- `index.html` — Full patched copy of your uploaded `index.html` with the CSS added at the end of `<head>`'s final `<style>` block and the social bar integrated into both:
  - the sidebar footer right below the Donate button (uses gradient ID `ig-brand-grad-sidebar`), and
  - the welcome screen footer right below Privacy / Terms (uses gradient ID `ig-brand-grad-home`).

Note: No existing LinkedIn, Instagram, or Facebook links were found in your uploaded `index.html`, so both placements were added cleanly without removing any existing content or scripts.
