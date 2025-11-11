import React, { useEffect, useMemo, useState } from 'react';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const toHex = (value) =>
  Math.round(clamp(value, 0, 255))
    .toString(16)
    .padStart(2, '0');

const hexToRgb = (hex) => {
  if (!hex || typeof hex !== 'string') return null;
  let value = hex.trim();
  if (!value.startsWith('#')) value = `#${value}`;
  if (value.length === 4) {
    value = `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`;
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) return null;
  const r = parseInt(value.slice(1, 3), 16);
  const g = parseInt(value.slice(3, 5), 16);
  const b = parseInt(value.slice(5, 7), 16);
  return { r, g, b };
};

const rgbToHex = (r, g, b) => `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();

const rgbToHsl = (r, g, b) => {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
};

const hslToRgbObject = (h, s, l) => {
  const sat = clamp(s, 0, 100) / 100;
  const light = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const hh = (h % 360) / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hh >= 0 && hh < 1) {
    r1 = c;
    g1 = x;
  } else if (hh >= 1 && hh < 2) {
    r1 = x;
    g1 = c;
  } else if (hh >= 2 && hh < 3) {
    g1 = c;
    b1 = x;
  } else if (hh >= 3 && hh < 4) {
    g1 = x;
    b1 = c;
  } else if (hh >= 4 && hh < 5) {
    r1 = x;
    b1 = c;
  } else if (hh >= 5 && hh < 6) {
    r1 = c;
    b1 = x;
  }

  const m = light - c / 2;
  const r = Math.round((r1 + m) * 255);
  const g = Math.round((g1 + m) * 255);
  const b = Math.round((b1 + m) * 255);

  return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255) };
};

const hexToOklch = (hex) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return { l: 0, c: 0, h: 0 };
  const { r, g, b } = rgb;
  const lightness = Math.round(((0.299 * r + 0.587 * g + 0.114 * b) / 255) * 100);
  const { h, s } = rgbToHsl(r, g, b);
  const chroma = clamp((s / 100) * 0.3, 0, 0.37);
  return { l: lightness, c: chroma, h };
};

const srgbToLinear = (value) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};

const relativeLuminance = (rgb) =>
  0.2126 * srgbToLinear(rgb.r) +
  0.7152 * srgbToLinear(rgb.g) +
  0.0722 * srgbToLinear(rgb.b);

const contrastRatioRgb = (rgb1, rgb2) => {
  const l1 = relativeLuminance(rgb1);
  const l2 = relativeLuminance(rgb2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
};

const calculateContrastRatio = (l1, l2) => {
  const lum1 = l1 / 100 + 0.05;
  const lum2 = l2 / 100 + 0.05;
  return Math.round((Math.max(lum1, lum2) / Math.min(lum1, lum2)) * 10) / 10;
};

const generateLightnessScale = (steps, gamma) => {
  const safeSteps = Math.max(3, steps);
  const stopCount = safeSteps - 1;

  return Array.from({ length: safeSteps }, (_, index) => {
    const linearValue = index / stopCount;
    const corrected = Math.pow(linearValue, gamma);
    const lightness = Math.round(corrected * 100);
    const gray = Math.round((lightness / 100) * 255);

    return {
      step: index + 1,
      linearValue: Math.round(linearValue * 100),
      correctedLightness: lightness,
      contrastRatio: calculateContrastRatio(lightness, 0),
      color: rgbToHex(gray, gray, gray),
      oklch: { l: lightness, c: 0, h: 0 },
      rgb: { r: gray, g: gray, b: gray }
    };
  });
};

const formatRatio = (ratio) => (ratio ? `${ratio.toFixed(2)}:1` : '—');

const LightnessGenerator = () => {
  const [steps, setSteps] = useState(8);
  const [gamma, setGamma] = useState(0.4);
  const [keyColors, setKeyColors] = useState([]);
  const [newKeyColor, setNewKeyColor] = useState('#808080');
  const [lightnessScale, setLightnessScale] = useState(() =>
    generateLightnessScale(8, 0.4)
  );
  const [environmentColor, setEnvironmentColor] = useState('#ffffff');
  const [environmentInput, setEnvironmentInput] = useState('#ffffff');
  const [previewMode, setPreviewMode] = useState('rgb');

  useEffect(() => {
    setLightnessScale(generateLightnessScale(steps, gamma));
  }, [steps, gamma]);

  useEffect(() => {
    setEnvironmentInput(environmentColor.toLowerCase());
  }, [environmentColor]);

  const addKeyColor = () => {
    const parsed = hexToRgb(newKeyColor);
    if (!parsed) return;

    const normalizedHex = rgbToHex(parsed.r, parsed.g, parsed.b);
    if (keyColors.some((color) => color.hex === normalizedHex)) return;

    const oklch = hexToOklch(normalizedHex);
    const hsl = rgbToHsl(parsed.r, parsed.g, parsed.b);

    setKeyColors((prev) => [
      ...prev,
      { hex: normalizedHex, oklch, rgb: parsed, hsl, name: `Color ${prev.length + 1}` }
    ]);
  };

  const removeKeyColor = (index) => {
    setKeyColors((prev) => prev.filter((_, i) => i !== index));
  };

  const environmentRgb = useMemo(() => hexToRgb(environmentColor) || { r: 255, g: 255, b: 255 }, [environmentColor]);

  const keyColorAnalysis = useMemo(() => {
    if (!lightnessScale.length) return [];
    return keyColors.map((color) => {
      const closest = lightnessScale.reduce((best, current) => {
        const currentDiff = Math.abs(current.correctedLightness - color.oklch.l);
        const bestDiff = Math.abs(best.correctedLightness - color.oklch.l);
        return currentDiff < bestDiff ? current : best;
      }, lightnessScale[0]);
      return { color, closest };
    });
  }, [keyColors, lightnessScale]);

  const keyColorPreviews = useMemo(() => {
    if (!keyColors.length) return [];
    return keyColors.map((color) => {
      const { h, s } = color.hsl || rgbToHsl(color.rgb.r, color.rgb.g, color.rgb.b);
      const chroma = clamp((s / 100) * 0.3, 0, 0.37);
      const stops = lightnessScale.map((step) => {
        const rgbVariant = hslToRgbObject(h, s, step.correctedLightness);
        const background = previewMode === 'rgb'
          ? `rgb(${rgbVariant.r}, ${rgbVariant.g}, ${rgbVariant.b})`
          : `oklch(${(step.correctedLightness / 100).toFixed(3)} ${chroma.toFixed(3)} ${color.oklch.h})`;
        return {
          step: step.step,
          lightness: step.correctedLightness,
          background,
          rgb: rgbVariant
        };
      });
      return { color, stops };
    });
  }, [keyColors, lightnessScale, previewMode]);

  const keyContrastData = useMemo(() => {
    if (!keyColors.length) return [];
    return keyColors.map((color) => {
      const { h, s } = color.hsl || rgbToHsl(color.rgb.r, color.rgb.g, color.rgb.b);
      const baseContrastEnv = contrastRatioRgb(color.rgb, environmentRgb);
      const stopRatios = lightnessScale.map((step) => {
        const rgbVariant = hslToRgbObject(h, s, step.correctedLightness);
        const contrastEnv = contrastRatioRgb(rgbVariant, environmentRgb);
        const contrastGray = contrastRatioRgb(rgbVariant, step.rgb);
        return {
          step: step.step,
          contrastEnv,
          contrastGray
        };
      });
      return { color, baseContrastEnv, stopRatios };
    });
  }, [keyColors, lightnessScale, environmentRgb]);

  const gammaCurvePath = useMemo(() => {
    const points = [];
    for (let i = 0; i <= 100; i += 2) {
      const corrected = Math.pow(i / 100, gamma);
      const x = 40 + (i / 100) * 320;
      const y = 220 - corrected * 180;
      points.push(`${x},${y}`);
    }
    return `M ${points.join(' L ')}`;
  }, [gamma]);

  const gammaMarkers = useMemo(
    () =>
      lightnessScale.map((step) => ({
        x: 40 + (step.linearValue / 100) * 320,
        y: 220 - (step.correctedLightness / 100) * 180
      })),
    [lightnessScale]
  );

  return (
    <div className="max-w-6xl mx-auto p-6 bg-white">
      <h1 className="text-3xl font-bold text-gray-800 mb-8">
        Lightness Scale Generator
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Number of Steps: {steps}
            </label>
            <input
              type="range"
              min="3"
              max="16"
              value={steps}
              onChange={(event) => setSteps(parseInt(event.target.value, 10))}
              className="w-full h-2 bg-gray-200 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Gamma Correction: {gamma.toFixed(1)}
            </label>
            <input
              type="range"
              min="0.1"
              max="2"
              step="0.1"
              value={gamma}
              onChange={(event) => setGamma(parseFloat(event.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg cursor-pointer"
            />
            <div className="text-xs text-gray-500 mt-1">
              Lower values (&lt;1.0) = lighter palette • Higher values (&gt;1.0) = darker palette
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Add Key Color
            </label>
            <div className="flex gap-2">
              <input
                type="color"
                value={newKeyColor}
                onChange={(event) => setNewKeyColor(event.target.value)}
                className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
              />
              <input
                type="text"
                value={newKeyColor}
                onChange={(event) => setNewKeyColor(event.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                placeholder="#808080"
              />
              <button
                onClick={addKeyColor}
                className="px-4 py-2 bg-blue-500 text-white text-sm rounded-md hover:bg-blue-600 transition"
              >
                Add
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Environment Color
            </label>
            <div className="flex gap-2">
              <input
                type="color"
                value={environmentColor}
                onChange={(event) => setEnvironmentColor(event.target.value)}
                className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
              />
              <input
                type="text"
                value={environmentInput}
                onChange={(event) => {
                  const value = event.target.value;
                  setEnvironmentInput(value);
                  if (hexToRgb(value)) {
                    setEnvironmentColor(value.toLowerCase());
                  }
                }}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm"
                placeholder="#ffffff"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="gamma-card mb-8">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Gamma Curve Preview</h2>
        <svg className="gamma-svg" viewBox="0 0 400 260" role="img" aria-label="Gamma curve vs linear curve">
          <rect x="0" y="0" width="400" height="260" fill="#ffffff" rx="12" />
          <line x1="40" y1="220" x2="360" y2="220" stroke="#d1d5db" strokeWidth="1" />
          <line x1="40" y1="220" x2="40" y2="40" stroke="#d1d5db" strokeWidth="1" />
          <path d="M 40 220 L 360 40" stroke="#9ca3af" strokeWidth="2" fill="none" strokeDasharray="6 4" />
          <path d={gammaCurvePath} stroke="#2563eb" strokeWidth="3" fill="none" />
          {gammaMarkers.map((point, index) => (
            <circle key={index} cx={point.x} cy={point.y} r="4" fill="#ef4444" stroke="#ffffff" strokeWidth="1.5" />
          ))}
          <text x="360" y="230" textAnchor="end" fontSize="10" fill="#6b7280">Linear input</text>
          <text x="25" y="50" textAnchor="middle" fontSize="10" fill="#6b7280" transform="rotate(-90 25 50)">Corrected output</text>
        </svg>
      </div>

      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">
          Generated Scale
        </h2>

        <div className="space-y-4 mb-6">
          {lightnessScale[0] && (
            <div className="flex items-center gap-4 p-3 bg-gray-100 rounded-lg">
              <div className="text-sm font-medium text-gray-700 w-20">
                Darkest:
              </div>
              <div
                className="w-12 h-12 border border-gray-300 rounded-md"
                style={{ backgroundColor: lightnessScale[0].color }}
              />
              <div className="text-sm text-gray-600">
                Step {lightnessScale[0].step} • L: {lightnessScale[0].correctedLightness}% • CR: {lightnessScale[0].contrastRatio}
              </div>
              <div className="text-xs text-gray-500 font-mono">
                OKLCH({lightnessScale[0].oklch.l}, {lightnessScale[0].oklch.c}, {lightnessScale[0].oklch.h}) |
                RGB({lightnessScale[0].rgb.r}, {lightnessScale[0].rgb.g}, {lightnessScale[0].rgb.b})
              </div>
            </div>
          )}

          {lightnessScale[lightnessScale.length - 1] && (
            <div className="flex items-center gap-4 p-3 bg-gray-100 rounded-lg">
              <div className="text-sm font-medium text-gray-700 w-20">
                Lightest:
              </div>
              <div
                className="w-12 h-12 border border-gray-300 rounded-md"
                style={{ backgroundColor: lightnessScale[lightnessScale.length - 1].color }}
              />
              <div className="text-sm text-gray-600">
                Step {lightnessScale[lightnessScale.length - 1].step} • L: {lightnessScale[lightnessScale.length - 1].correctedLightness}% • CR: {lightnessScale[lightnessScale.length - 1].contrastRatio}
              </div>
              <div className="text-xs text-gray-500 font-mono">
                OKLCH({lightnessScale[lightnessScale.length - 1].oklch.l}, {lightnessScale[lightnessScale.length - 1].oklch.c}, {lightnessScale[lightnessScale.length - 1].oklch.h}) |
                RGB({lightnessScale[lightnessScale.length - 1].rgb.r}, {lightnessScale[lightnessScale.length - 1].rgb.g}, {lightnessScale[lightnessScale.length - 1].rgb.b})
              </div>
            </div>
          )}
        </div>

        {keyColors.length > 0 && (
          <div className="space-y-4 mb-6">
            <h3 className="text-lg font-medium text-gray-700">Key Colors</h3>
            {keyColors.map((color, index) => (
              <div
                key={color.hex}
                className="flex items-center gap-4 p-3 bg-blue-50 rounded-lg border border-blue-200"
              >
                <div className="text-sm font-medium text-blue-700 w-20">
                  Key {index + 1}:
                </div>
                <div
                  className="w-12 h-12 border border-gray-300 rounded-md"
                  style={{ backgroundColor: color.hex }}
                />
                <div className="text-sm text-gray-600 flex-1">
                  {color.hex} • L: {color.oklch.l}%
                </div>
                <div className="text-xs text-gray-500 font-mono">
                  OKLCH({color.oklch.l}, {color.oklch.c}, {color.oklch.h}) |
                  RGB({color.rgb.r}, {color.rgb.g}, {color.rgb.b})
                </div>
                <button
                  onClick={() => removeKeyColor(index)}
                  className="text-red-500 hover:text-red-700 text-sm px-2 py-1 border border-red-300 rounded transition"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {lightnessScale.length > 2 && (
          <div>
            <h3 className="text-lg font-medium text-gray-700 mb-3">
              Working Palette
            </h3>
            <div className="palette-row">
              {lightnessScale.slice(1, -1).map((item) => (
                <div key={item.step} className="palette-swatch">
                  <div
                    className="palette-box"
                    style={{ backgroundColor: item.color }}
                  />
                  <div className="palette-label">
                    <div>Step {item.step}</div>
                    <div>L: {item.correctedLightness}%</div>
                    <div>CR: {item.contrastRatio}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {keyColorPreviews.length > 0 && (
        <div className="mb-8">
          <div className="key-preview-header">
            <h2 className="text-xl font-semibold text-gray-800">Key Color Previews</h2>
            <div className="toggle-group">
              <button
                type="button"
                className={`toggle-button ${previewMode === 'rgb' ? 'active' : ''}`}
                onClick={() => setPreviewMode('rgb')}
              >
                RGB preview
              </button>
              <button
                type="button"
                className={`toggle-button ${previewMode === 'oklch' ? 'active' : ''}`}
                onClick={() => setPreviewMode('oklch')}
              >
                OKLCH preview
              </button>
            </div>
          </div>
          <div className="space-y-4">
            {keyColorPreviews.map(({ color, stops }) => (
              <div key={color.hex} className="key-scale-card">
                <div className="key-scale-header">
                  <span className="key-color-dot" style={{ backgroundColor: color.hex }} />
                  <span className="key-color-label">{color.hex}</span>
                </div>
                <div className="palette-row">
                  {stops.map((stop) => (
                    <div key={stop.step} className="palette-swatch">
                      <div
                        className="palette-box"
                        style={{ background: stop.background }}
                      />
                      <div className="palette-label">
                        <div>Step {stop.step}</div>
                        <div>L: {stop.lightness}%</div>
                        {previewMode === 'rgb' ? (
                          <div>{`rgb(${stop.rgb.r}, ${stop.rgb.g}, ${stop.rgb.b})`}</div>
                        ) : (
                          <div>{`oklch(${(stop.lightness / 100).toFixed(2)} ${color.oklch.c.toFixed(2)} ${color.oklch.h})`}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">
          Scale Data
        </h2>
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white border border-gray-300 rounded-lg">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">
                  Step
                </th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">
                  Linear Value
                </th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">
                  Corrected Lightness
                </th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">
                  Contrast Ratio
                </th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">
                  OKLCH Value
                </th>
                <th className="px-4 py-2 text-left text-sm font-medium text-gray-700">
                  RGB Value
                </th>
              </tr>
            </thead>
            <tbody>
              {lightnessScale.map((item, index) => (
                <tr
                  key={item.step}
                  className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}
                >
                  <td className="px-4 py-2 text-sm">{item.step}</td>
                  <td className="px-4 py-2 text-sm">{item.linearValue}%</td>
                  <td className="px-4 py-2 text-sm font-semibold">
                    {item.correctedLightness}%
                  </td>
                  <td className="px-4 py-2 text-sm">{item.contrastRatio}</td>
                  <td className="px-4 py-2 text-sm font-mono">
                    oklch({item.oklch.l}% {item.oklch.c}% {item.oklch.h})
                  </td>
                  <td className="px-4 py-2 text-sm font-mono">
                    rgb({item.rgb.r}, {item.rgb.g}, {item.rgb.b})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {keyContrastData.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            Key Color Contrast Ratios
          </h2>
          <div className="contrast-table-wrapper">
            <table className="contrast-table">
              <thead>
                <tr>
                  <th>Key Color</th>
                  <th>vs Env</th>
                  {lightnessScale.map((step) => (
                    <th key={step.step}>{`vs Step ${step.step}`}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {keyContrastData.map(({ color, baseContrastEnv, stopRatios }) => (
                  <tr key={color.hex}>
                    <td>
                      <div className="contrast-color-label">
                        <span className="key-color-dot" style={{ backgroundColor: color.hex }} />
                        <span>{color.hex}</span>
                      </div>
                    </td>
                    <td>{formatRatio(baseContrastEnv)}</td>
                    {stopRatios.map((ratio) => (
                      <td key={ratio.step}>
                        <div className="contrast-cell">
                          <span>{formatRatio(ratio.contrastGray)}</span>
                          <span className="contrast-subtext">env {formatRatio(ratio.contrastEnv)}</span>
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {keyColorAnalysis.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">
            Key Color Analysis
          </h2>
          <div className="space-y-3">
            {keyColorAnalysis.map(({ color, closest }) => (
              <div key={color.hex} className="p-4 border border-gray-200 rounded-lg">
                <div className="flex items-center gap-4 mb-2">
                  <div
                    className="w-12 h-12 rounded border border-gray-300"
                    style={{ backgroundColor: color.hex }}
                  />
                  <div>
                    <div className="font-semibold">{color.hex}</div>
                    <div className="text-sm text-gray-600">
                      OKLCH Lightness: {color.oklch.l}%
                    </div>
                  </div>
                </div>
                <div className="text-sm space-y-1">
                  <div>
                    <strong>Closest Scale Step:</strong> Step {closest.step} (L: {closest.correctedLightness}%)
                  </div>
                  <div>
                    <strong>Lightness Difference:</strong> {Math.abs(color.oklch.l - closest.correctedLightness)}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 p-4 bg-gray-50 rounded-lg">
        <h3 className="text-lg font-semibold text-gray-800 mb-2">
          Current Formula
        </h3>
        <div className="font-mono text-sm">
          Corrected_Lightness = 100 × (Linear_Value / 100)
          <sup>{gamma.toFixed(1)}</sup>
        </div>
        <div className="text-xs text-gray-600 mt-1">
          Linear_Value spans 0–100 across {steps} steps • Colors use a simplified OKLCH-based lightness estimate
        </div>
      </div>
    </div>
  );
};

export default LightnessGenerator;

