"use client";

import { useState, useMemo, useCallback } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Maximize2, Minimize2, Image as ImageIcon } from "lucide-react";
import type { NanoBananaSchema } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  schema?: NanoBananaSchema;
  svgUrl?: string;
}

const nodeTypeColors: Record<string, string> = {
  concept: "#f59e0b",
  entity: "#3b82f6",
  event: "#10b981",
  location: "#8b5cf6",
  person: "#ec4899",
  default: "#64748b",
};

export default function DiagramViewer({ schema, svgUrl }: Props) {
  const [fullscreen, setFullscreen] = useState(false);
  const [showSvg, setShowSvg] = useState(!schema && !!svgUrl);

  const { nodes, edges } = useMemo(() => {
    if (!schema) return { nodes: [], edges: [] };

    const rfNodes: Node[] = schema.nodes.map((n, i) => ({
      id: n.id,
      position: n.position || { x: (i % 4) * 250 + 50, y: Math.floor(i / 4) * 180 + 50 },
      data: { label: n.label },
      style: {
        background: nodeTypeColors[n.type] || nodeTypeColors.default,
        color: "#fff",
        border: "none",
        borderRadius: "12px",
        padding: "12px 20px",
        fontSize: "13px",
        fontWeight: 600,
        boxShadow: `0 4px 20px ${(nodeTypeColors[n.type] || nodeTypeColors.default)}40`,
      },
    }));

    const rfEdges: Edge[] = schema.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.label,
      animated: true,
      style: { stroke: "#475569", strokeWidth: 2 },
      labelStyle: { fill: "#94a3b8", fontSize: 11 },
    }));

    return { nodes: rfNodes, edges: rfEdges };
  }, [schema]);

  const toggleFullscreen = useCallback(() => {
    setFullscreen((f) => !f);
  }, []);

  if (!schema && !svgUrl) return null;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-sage-border/30 bg-sage-deeper transition-all",
        fullscreen ? "fixed inset-0 z-50 rounded-none" : "h-[400px] sm:h-[500px]"
      )}
    >
      <div className="absolute right-3 top-3 z-10 flex gap-2">
        {schema && svgUrl && (
          <button
            onClick={() => setShowSvg((s) => !s)}
            className="glass flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs text-slate-300 transition-colors hover:text-white"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            {showSvg ? "Interactive" : "Image"}
          </button>
        )}
        <button
          onClick={toggleFullscreen}
          className="glass flex items-center justify-center rounded-lg p-2 text-slate-300 transition-colors hover:text-white"
        >
          {fullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </div>

      {showSvg && svgUrl ? (
        <div className="flex h-full items-center justify-center p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={svgUrl}
            alt="Story diagram"
            className="max-h-full max-w-full object-contain"
          />
        </div>
      ) : schema ? (
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          proOptions={{ hideAttribution: true }}
          style={{ background: "#020617" }}
        >
          <Background color="#1e293b" gap={20} />
          <Controls
            style={{
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "8px",
            }}
          />
          <MiniMap
            style={{ background: "#0f172a", border: "1px solid #334155" }}
            nodeColor={(n) => (n.style?.background as string) || "#64748b"}
          />
        </ReactFlow>
      ) : null}
    </div>
  );
}
