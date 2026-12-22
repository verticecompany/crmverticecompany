import React, { memo } from "react";
import { Handle } from "react-flow-renderer";
import { ArrowForwardIos, ContentCopy, Delete } from "@mui/icons-material";
import { useNodeStorage } from "../../../stores/useNodeStorage";

/**
 * Cartão base limpo para os nós do FlowBuilder, mantendo a estética Vértice
 * (superfície clara, borda sutil, ações rápidas de duplicar/excluir e handles padronizados).
 */
export const FlowNodeCard = memo(
  ({
    id,
    title,
    icon,
    accentColor = "#2563EB",
    isConnectable,
    showTarget = true,
    handles,
    children,
    width = 220
  }) => {
    const storageItems = useNodeStorage();
    const resolvedHandles = Array.isArray(handles)
      ? handles
      : [{ id: "a", label: null }];

    return (
      <div
        style={{
          backgroundColor: "#ffffff",
          padding: "10px 12px",
          borderRadius: 10,
          boxShadow: "0 2px 8px rgba(15, 23, 42, 0.06)",
          border: "1px solid rgba(15, 23, 42, 0.1)",
          width,
          position: "relative",
          fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif'
        }}
      >
        {showTarget && (
          <Handle
            type="target"
            position="left"
            style={{
              background: accentColor,
              width: 16,
              height: 16,
              top: 20,
              left: -10,
              cursor: "pointer"
            }}
            isConnectable={isConnectable}
          >
            <ArrowForwardIos
              sx={{
                color: "#ffffff",
                width: 9,
                height: 9,
                marginLeft: "2.5px",
                marginBottom: "1px",
                pointerEvents: "none"
              }}
            />
          </Handle>
        )}

        <div
          style={{
            display: "flex",
            position: "absolute",
            right: 8,
            top: 8,
            cursor: "pointer",
            gap: 6
          }}
        >
          <ContentCopy
            onClick={() => {
              storageItems.setNodesStorage(id);
              storageItems.setAct("duplicate");
            }}
            sx={{ width: 13, height: 13, color: "#64748B" }}
          />
          <Delete
            onClick={() => {
              storageItems.setNodesStorage(id);
              storageItems.setAct("delete");
            }}
            sx={{ width: 13, height: 13, color: "#EF4444" }}
          />
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            marginBottom: 6,
            paddingRight: 36
          }}
        >
          <span
            style={{
              color: accentColor,
              display: "inline-flex",
              alignItems: "center"
            }}
          >
            {icon}
          </span>
          <span
            style={{
              color: "#0F172A",
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "-0.01em"
            }}
          >
            {title}
          </span>
        </div>

        {children && (
          <div
            style={{
              color: "#334155",
              fontSize: 11.5,
              lineHeight: 1.4,
              backgroundColor: "#F8FAFC",
              borderRadius: 6,
              padding: "6px 8px",
              border: "1px solid rgba(15, 23, 42, 0.05)"
            }}
          >
            {children}
          </div>
        )}

        {resolvedHandles.length === 1 && !resolvedHandles[0].label ? (
          <Handle
            type="source"
            position="right"
            id={resolvedHandles[0].id}
            style={{
              background: accentColor,
              width: 16,
              height: 16,
              top: "55%",
              right: -10,
              cursor: "pointer"
            }}
            isConnectable={isConnectable}
          >
            <ArrowForwardIos
              sx={{
                color: "#ffffff",
                width: 9,
                height: 9,
                marginLeft: "2.5px",
                marginBottom: "1px",
                pointerEvents: "none"
              }}
            />
          </Handle>
        ) : (
          <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
            {resolvedHandles.map((h) => (
              <div
                key={h.id}
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  paddingRight: 8,
                  minHeight: 20
                }}
              >
                <span
                  style={{
                    fontSize: 10.5,
                    color: "#334155",
                    backgroundColor: "#EFF6FF",
                    padding: "2px 7px",
                    borderRadius: 4,
                    maxWidth: 165,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap"
                  }}
                >
                  {h.label}
                </span>
                <Handle
                  type="source"
                  position="right"
                  id={h.id}
                  style={{
                    background: h.color || accentColor,
                    width: 14,
                    height: 14,
                    right: -18,
                    top: "50%",
                    transform: "translateY(-50%)",
                    cursor: "pointer"
                  }}
                  isConnectable={isConnectable}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
);

export default FlowNodeCard;
