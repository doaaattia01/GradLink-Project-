import { useState } from 'react';

// Thumbnail "screenshot" tile for a CV template card. Renders the registered
// image, or a neutral grey placeholder when the file is missing or 404s.
// Aspect ratio is locked to A4 portrait (240 x 340) so all cards align cleanly.
export default function TemplateThumbnail({ src, alt = '', style = {}, className = '' }) {
    const [errored, setErrored] = useState(false);
    const showFallback = !src || errored;

    const baseStyle = {
        display: 'block',
        width: '100%',
        aspectRatio: '240 / 340',
        background: '#ffffff',
        border: '1px solid rgba(15, 23, 42, 0.12)',
        borderRadius: 4,
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.10), 0 2px 8px rgba(15, 23, 42, 0.04)',
        objectFit: 'cover',
        objectPosition: 'top',
        ...style,
    };

    if (showFallback) {
        return (
            <div
                className={`template-thumbnail template-thumbnail-fallback ${className}`}
                style={{
                    ...baseStyle,
                    background: '#e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#94a3b8',
                    fontSize: 11,
                    fontWeight: 500,
                    letterSpacing: 0.4,
                    textTransform: 'uppercase',
                }}
                role="img"
                aria-label={alt || 'No preview available'}
            >
                No preview
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            onError={() => setErrored(true)}
            className={`template-thumbnail ${className}`}
            style={baseStyle}
        />
    );
}
