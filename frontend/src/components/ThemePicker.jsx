import { useEffect, useRef, useState } from 'react';
import { Palette, RotateCcw, X, Check } from 'lucide-react';

const STORAGE_KEY = 'portfolio_theme_v1';

const ACCENT_PRESETS = [
  { name: 'Ember', hex: '#ff5a36' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Violet', hex: '#8b5cf6' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Rose', hex: '#f43f5e' },
];

const SURFACE_PRESETS = [
  { id: 'obsidian', name: 'Obsidian', bg: '#08090d', card: '#0c0e14', hover: '#11141d' },
  { id: 'midnight', name: 'Midnight', bg: '#070b14', card: '#0c1220', hover: '#121b2e' },
  { id: 'pitch', name: 'Pitch', bg: '#030305', card: '#090a0f', hover: '#10121a' },
];

const DEFAULT_THEME = {
  accent: '#ff5a36',
  surface: 'obsidian',
};

function normalizeHex(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const prefixed = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return /^#[0-9a-fA-F]{6}$/.test(prefixed) ? prefixed.toLowerCase() : null;
}

function hexToRgb(hex) {
  const clean = hex.slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function mixWithWhite(hex, whiteRatio) {
  const { r, g, b } = hexToRgb(hex);
  const blend = (channel) => Math.round(channel + (255 - channel) * whiteRatio);
  const toHex = (n) => n.toString(16).padStart(2, '0');
  return `#${toHex(blend(r))}${toHex(blend(g))}${toHex(blend(b))}`;
}

function applyThemeToDocument(theme) {
  const root = document.documentElement;
  const validAccent = normalizeHex(theme?.accent) || DEFAULT_THEME.accent;
  const { r, g, b } = hexToRgb(validAccent);
  const surface =
    SURFACE_PRESETS.find((item) => item.id === theme?.surface) || SURFACE_PRESETS[0];

  root.style.setProperty('--accent', validAccent);
  root.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
  root.style.setProperty('--accent-bright', mixWithWhite(validAccent, 0.24));
  root.style.setProperty('--accent-tint', mixWithWhite(validAccent, 0.78));
  root.style.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.14)`);
  root.style.setProperty('--accent-border', `rgba(${r}, ${g}, ${b}, 0.38)`);
  root.style.setProperty('--bg', surface.bg);
  root.style.setProperty('--card-bg', surface.card);
  root.style.setProperty('--card-bg-hover', surface.hover);
}

function loadSavedTheme() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw);
    const accent = normalizeHex(parsed?.accent) || DEFAULT_THEME.accent;
    const surface = SURFACE_PRESETS.some((s) => s.id === parsed?.surface)
      ? parsed.surface
      : DEFAULT_THEME.surface;
    return { accent, surface };
  } catch {
    return DEFAULT_THEME;
  }
}

export default function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(loadSavedTheme);
  const [hexDraft, setHexDraft] = useState(() => loadSavedTheme().accent.toUpperCase());
  const containerRef = useRef(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    setHexDraft(theme.accent.toUpperCase());
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // Ignore storage quota / privacy mode failures gracefully.
    }
  }, [theme]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [open]);

  const setAccent = (hex) => {
    const normalized = normalizeHex(hex);
    if (!normalized) return;
    setTheme((prev) => ({ ...prev, accent: normalized }));
  };

  const handleHexInput = (value) => {
    setHexDraft(value.toUpperCase());
    const normalized = normalizeHex(value);
    if (normalized) {
      setTheme((prev) => ({ ...prev, accent: normalized }));
    }
  };

  const handleHexBlur = () => {
    const normalized = normalizeHex(hexDraft);
    setHexDraft((normalized || theme.accent).toUpperCase());
  };

  const resetTheme = () => {
    setTheme(DEFAULT_THEME);
  };

  return (
    <div ref={containerRef} className="theme-picker-root">
      {open && (
        <div
          className="theme-picker-panel"
          role="dialog"
          aria-label="Theme color customizer"
        >
          <div className="theme-picker-head">
            <div className="theme-picker-title">
              <Palette size={15} color="var(--accent)" />
              <span>Theme Studio</span>
            </div>
            <div className="theme-picker-head-actions">
              <button
                type="button"
                className="theme-icon-btn"
                onClick={resetTheme}
                title="Reset to default theme"
                aria-label="Reset theme"
              >
                <RotateCcw size={13} />
              </button>
              <button
                type="button"
                className="theme-icon-btn"
                onClick={() => setOpen(false)}
                title="Close"
                aria-label="Close theme customizer"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="theme-section">
            <span className="theme-section-label">Accent Color</span>
            <div className="theme-swatch-grid">
              {ACCENT_PRESETS.map((preset) => {
                const active = theme.accent.toLowerCase() === preset.hex;
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    className={`theme-swatch ${active ? 'is-active' : ''}`}
                    style={{ background: preset.hex }}
                    onClick={() => setAccent(preset.hex)}
                    title={`${preset.name} (${preset.hex})`}
                    aria-label={`Select ${preset.name} accent color`}
                    aria-pressed={active}
                  >
                    {active && <Check size={13} strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="theme-section">
            <span className="theme-section-label">Custom Picker</span>
            <div className="theme-custom-row">
              <label className="theme-color-well" title="Pick any accent color">
                <input
                  type="color"
                  value={theme.accent}
                  onChange={(e) => setAccent(e.target.value)}
                  aria-label="Custom accent color picker"
                />
              </label>
              <input
                type="text"
                className="theme-hex-input"
                value={hexDraft}
                maxLength={7}
                spellCheck={false}
                onChange={(e) => handleHexInput(e.target.value)}
                onBlur={handleHexBlur}
                aria-label="Hex color code"
                placeholder="#FF5A36"
              />
            </div>
          </div>

          <div className="theme-section">
            <span className="theme-section-label">Backdrop Mood</span>
            <div className="theme-surface-row">
              {SURFACE_PRESETS.map((preset) => {
                const active = theme.surface === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`theme-surface-chip ${active ? 'is-active' : ''}`}
                    onClick={() => setTheme((prev) => ({ ...prev, surface: preset.id }))}
                    aria-pressed={active}
                  >
                    <span
                      className="theme-surface-dot"
                      style={{ background: preset.bg }}
                    />
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        className={`theme-trigger-btn ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Customize website theme color"
        title="Customize website color"
      >
        <span className="theme-trigger-dot" />
        <Palette size={15} />
        <span className="theme-trigger-label">Theme</span>
      </button>
    </div>
  );
}
