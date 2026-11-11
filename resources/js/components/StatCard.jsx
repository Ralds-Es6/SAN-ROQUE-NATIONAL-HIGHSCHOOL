import React from 'react';

const BADGE_STYLES = {
    success: { bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' },
    warning: { bg: '#FFFBEB', color: '#B45309', border: '#FDE68A' },
    error:   { bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA' },
    info:    { bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' },
    teal:    { bg: '#F0FDFA', color: '#0F766E', border: '#99F6E4' },
    neutral: { bg: '#F8FAFC', color: '#475569', border: '#E2E8F0' },
};

export default function StatCard({
    title,
    value,
    unit,
    subtitle,
    subtitleColor,
    icon: Icon,
    color,
    iconColor,
    badge,
    badgeVariant = 'neutral',
    trend,
    trendDirection = 'up',
    onClick,
}) {
    const badgeStyle = BADGE_STYLES[badgeVariant] || BADGE_STYLES.neutral;
    const resolvedIconColor = iconColor || color || '#059669';

    return (
        <div
            className={`stat-card ${onClick ? 'stat-card-clickable' : ''}`}
            onClick={onClick}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onKeyDown={
                onClick
                    ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onClick();
                          }
                      }
                    : undefined
            }
        >
            <div className="stat-header">
                <span className="stat-title">{title}</span>
                {Icon && (
                    <div
                        className="stat-icon-wrapper"
                        style={{ color: resolvedIconColor }}
                    >
                        <Icon size={18} strokeWidth={2} />
                    </div>
                )}
            </div>

            <div className="stat-body">
                <div className="stat-value">
                    {value}
                    {unit && (
                        <span
                            style={{
                                fontSize: '0.875rem',
                                fontWeight: 600,
                                color: '#64748B',
                                marginLeft: '0.25rem',
                            }}
                        >
                            {unit}
                        </span>
                    )}
                </div>
            </div>

            {(subtitle || badge || trend) && (
                <div className="stat-footer">
                    {subtitle && (
                        <span
                            className="stat-desc"
                            style={
                                subtitleColor
                                    ? { color: subtitleColor, fontWeight: 600 }
                                    : undefined
                            }
                        >
                            {subtitle}
                        </span>
                    )}

                    {badge && (
                        <span
                            className="stat-badge"
                            style={{
                                background: badgeStyle.bg,
                                color: badgeStyle.color,
                                borderColor: badgeStyle.border,
                            }}
                        >
                            {badge}
                        </span>
                    )}

                    {trend && (
                        <span className={`stat-trend ${trendDirection}`}>
                            {trend}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}
