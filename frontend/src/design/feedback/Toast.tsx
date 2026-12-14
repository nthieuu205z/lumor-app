import type * as React from 'react'

export interface ToastProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode
  undoLabel?: string
  /** Có onUndo thì toast sống lâu hơn và hiện liên kết Hoàn tác. */
  onUndo?: () => void
}

/** Toast xác nhận. Tự tắt sau 4s; có Hoàn tác thì 8–10s. */
export function Toast({ children, undoLabel = 'Hoàn tác', onUndo, style, ...rest }: ToastProps): React.ReactElement {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        background: "var(--ma-bg-inverse)",
        color: "var(--ma-text-on-inverse)",
        padding: "12px 16px",
        fontFamily: "var(--ma-font-ui)",
        fontSize: 13.5,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        borderRadius: "var(--ma-radius)",
        boxShadow: "none",
        ...(style || {}),
      }}
      {...rest}
    >
      <span>{children}</span>
      {onUndo ? (
        <button
          type="button"
          onClick={onUndo}
          style={{
            font: "inherit",
            fontWeight: 600,
            color: "var(--ma-text-secondary-on-inverse)",
            background: "none",
            border: 0,
            minHeight: "var(--ma-hit-mobile)",
            padding: "0 4px",
            cursor: "pointer",
            textUnderlineOffset: 3,
            whiteSpace: "nowrap",
          }}
        >
          {undoLabel}
        </button>
      ) : null}
    </div>
  )
}
